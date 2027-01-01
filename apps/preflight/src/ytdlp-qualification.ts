import { randomUUID } from "node:crypto";
import { detectPlatform } from "@tikdd/platform";
import {
  ProviderError,
  instagramReelUrl,
  isOkVideo, isXArtifactUrl,
  YtDlpIsolatedProvider,
  isYtDlpDeliveryCapability,
  type ResolverProvider
} from "@tikdd/providers";

const SUPPORTED_PLATFORMS = ["youtube", "streamable", "instagram", "x", "odnoklassniki"] as const;
type QualificationPlatform = (typeof SUPPORTED_PLATFORMS)[number];
const CAPABILITIES = ["direct", "relay", "artifact"] as const;
const SAMPLE_ID_PATTERN = /^[a-z0-9](?:[a-z0-9_-]{0,38}[a-z0-9])?$/;
const MAXIMUM_SAMPLES = 2;
// Keep qualification spacing at or above the Runner's YouTube admission guard.
export const YTDLP_QUALIFICATION_INTERVAL_MS = 15_000;

export type YtDlpQualificationCapability = (typeof CAPABILITIES)[number];

export interface YtDlpQualificationSample {
  id: string;
  platform: QualificationPlatform;
  sourceUrl: string;
  canonicalUrl: string;
}

export interface YtDlpQualificationPlan {
  capability: YtDlpQualificationCapability;
  samples: readonly YtDlpQualificationSample[];
}

export interface YtDlpQualificationResult {
  sampleId: string;
  platform: QualificationPlatform;
  capability: YtDlpQualificationCapability;
  outcome: "resolved" | "failed";
  formatCount: number;
  candidateCount: number;
  hostPolicyIds: readonly string[];
  deliveryModes: readonly string[];
  thumbnailStatus: "accepted" | "missing";
  failureCode: string | null;
  durationMs: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseYtDlpQualificationPlan(value: unknown): YtDlpQualificationPlan {
  if (!isRecord(value) || !CAPABILITIES.includes(value.capability as YtDlpQualificationCapability) ||
      !Array.isArray(value.samples) || value.samples.length < 1 || value.samples.length > MAXIMUM_SAMPLES) {
    throw new Error("yt-dlp qualification requires one or two samples and a reviewed capability.");
  }
  const identifiers = new Set<string>();
  const urls = new Set<string>();
  const samples = value.samples.map((candidate): YtDlpQualificationSample => {
    if (!isRecord(candidate) || typeof candidate.id !== "string" || !SAMPLE_ID_PATTERN.test(candidate.id) ||
        identifiers.has(candidate.id) || typeof candidate.url !== "string" || candidate.url.length > 4_096) {
      throw new Error("yt-dlp qualification samples must have unique bounded identifiers and URLs.");
    }
    identifiers.add(candidate.id);
    const detected = detectPlatform(candidate.url);
    if (!(SUPPORTED_PLATFORMS as readonly string[]).includes(detected.platform)) {
      throw new Error("yt-dlp qualification accepts reviewed YouTube or Streamable samples, public Instagram Reels and X posts.");
    }
    const platform = detected.platform as QualificationPlatform;
    if (!isYtDlpDeliveryCapability(platform, value.capability)) {
      throw new Error("Streamable, X and Instagram qualification requires the artifact capability.");
    }
    const canonicalUrl = platform === "instagram" ? instagramReelUrl(candidate.url) : detected.canonicalUrl;
    if (platform === "odnoklassniki" && !isOkVideo(detected.canonicalUrl)) throw new Error("Expected a public OK.ru video.");
    if (platform === "x" && !isXArtifactUrl(detected.canonicalUrl)) throw new Error("Expected an X status URL.");
    if (!canonicalUrl || urls.has(canonicalUrl)) throw new Error("yt-dlp qualification samples must have distinct URLs matching the reviewed format.");
    urls.add(canonicalUrl);
    return { id: candidate.id, platform, sourceUrl: candidate.url, canonicalUrl };
  });
  if (samples.some(sample => sample.platform === "x") && samples.some(sample => sample.platform !== "x")) {
    throw new Error("Qualify X separately.");
  }
  if (samples.some(sample => sample.platform === "instagram") && samples.some(sample => sample.platform !== "instagram")) {
    throw new Error("Qualify Instagram separately.");
  }
  if (samples.some(s => s.platform === "odnoklassniki") && samples.some(s => s.platform !== "odnoklassniki")) {
    throw new Error("Qualify OK.ru separately.");
  }
  return { capability: value.capability as YtDlpQualificationCapability, samples };
}

export function assertYtDlpQualificationPlatforms(plan: YtDlpQualificationPlan, declared: string | undefined): void {
  const platforms = (declared ?? "").split(",");
  const detected = new Set<string>(plan.samples.map(({ platform }) => platform));
  if (platforms.length !== detected.size || new Set(platforms).size !== platforms.length ||
      platforms.some((platform) => !detected.has(platform))) {
    throw new Error("Declared yt-dlp qualification platforms must match sample platforms exactly.");
  }
}

export function assertYtDlpQualificationTrafficIsolation(
  plan: YtDlpQualificationPlan,
  input: { enabled?: string | undefined; approvedPlatforms?: string | undefined; verifiedCapabilities?: string | undefined }
): void {
  const approved = new Set((input.approvedPlatforms ?? "").split(",").map((value) => value.trim()).filter(Boolean));
  const capabilities = (input.verifiedCapabilities ?? "").split(",").map((value) => value.trim()).filter(Boolean);
  const platforms = new Set(plan.samples.map((sample) => sample.platform));
  if ([...platforms].some((platform) => approved.has(platform) || capabilities.some((entry) => entry.split(":", 1)[0] === platform))) {
    throw new Error("yt-dlp qualification overlaps an active Worker capability.");
  }
  if (input.enabled === "true" && approved.size === 0 && capabilities.length > 0) {
    throw new Error("yt-dlp qualification runtime configuration is inconsistent.");
  }
}

function summarize(
  sample: YtDlpQualificationSample,
  capability: YtDlpQualificationCapability,
  resolution: Awaited<ReturnType<ResolverProvider["resolve"]>>,
  durationMs: number
): YtDlpQualificationResult {
  return {
    sampleId: sample.id,
    platform: sample.platform,
    capability,
    outcome: "resolved",
    formatCount: resolution.result.formats.length,
    candidateCount: resolution.candidates.length,
    hostPolicyIds: [...new Set(resolution.candidates.map((candidate) => candidate.hostPolicyId))].sort(),
    deliveryModes: [...new Set(resolution.candidates.map((candidate) => candidate.mode))].sort(),
    thumbnailStatus: resolution.result.media.thumbnailUrl ? "accepted" : "missing",
    failureCode: null,
    durationMs
  };
}

export async function runYtDlpQualification(
  plan: YtDlpQualificationPlan,
  options: {
    apiUrl: string;
    hmacSecret: string;
    sleep?: (milliseconds: number) => Promise<void>;
    providerFactory?: () => ResolverProvider;
  }
): Promise<readonly YtDlpQualificationResult[]> {
  if (options.hmacSecret.trim().length < 32) throw new Error("yt-dlp qualification requires a configured Runner secret.");
  const approvedPlatforms = [...new Set(plan.samples.map((sample) => sample.platform))];
  const provider = options.providerFactory?.() ?? new YtDlpIsolatedProvider({
    enabled: true,
    apiUrl: options.apiUrl,
    hmacSecret: options.hmacSecret,
    approvedPlatforms,
    deliveryVerifiedCapabilities: Object.fromEntries(approvedPlatforms.map((platform) => [platform, plan.capability]))
  });
  const sleep = options.sleep ?? ((milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)));
  const results: YtDlpQualificationResult[] = [];
  for (const [index, sample] of plan.samples.entries()) {
    if (index > 0) await sleep(YTDLP_QUALIFICATION_INTERVAL_MS);
    const startedAt = Date.now();
    try {
      const resolution = await provider.resolve({
        taskId: randomUUID(), sourceUrl: sample.sourceUrl, canonicalUrl: sample.canonicalUrl, platform: sample.platform
      });
      results.push(summarize(sample, plan.capability, resolution, Date.now() - startedAt));
    } catch (error) {
      results.push({
        sampleId: sample.id, platform: sample.platform, capability: plan.capability, outcome: "failed",
        formatCount: 0, candidateCount: 0, hostPolicyIds: [], deliveryModes: [], thumbnailStatus: "missing",
        failureCode: error instanceof ProviderError ? error.failureCode : "provider_unavailable",
        durationMs: Date.now() - startedAt
      });
    }
    if ((sample.platform === "instagram" || sample.platform === "x" || sample.platform === "odnoklassniki") && results.at(-1)?.outcome !== "resolved") break;
  }
  return results;
}
