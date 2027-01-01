import { createHash } from "node:crypto";
import {
  ProviderManifestSchema,
  RegionIdSchema,
  ResolveResultSchema,
  type Platform,
  type ProviderAttempt,
  type ProviderManifest as ProviderManifestContract,
  type ProviderPlatformCapability as ProviderPlatformCapabilityContract,
  type RegionId,
  type ResolveResult
} from "@tikdd/contracts";
import {
  CompleteProviderResolutionSchema,
  ProviderResolutionSchema,
  type ProviderResolution
} from "@tikdd/delivery-core";
import type {
  ProviderCircuitKey,
  ProviderRoutingHealthSnapshot,
  ProviderRoutingHealthSource
} from "@tikdd/routing-health";
import {
  StaticRolloutSource,
  type ProviderRolloutSource
} from "@tikdd/rollout-control";
import { effectiveRouteScore, rankEffectiveRoutes } from "@tikdd/route-policy";
import {
  NoProviderAvailableError,
  ProviderError,
  ProviderRoutingError
} from "./errors";

export { NoProviderAvailableError, ProviderError, ProviderRoutingError } from "./errors";
export {
  resolveJobAttemptsForPlatform,
  shouldAutomaticallyRetryProviderFailure
} from "./retry-policy";
export {
  FailureInjectionProvider,
  type FailureInjectionOutcome,
  type FailureInjectionProviderOptions
} from "./failure-injection";
export { DLPandaProvider, type DLPandaProviderOptions } from "./adapters/dlpanda";
export {
  FDownIsuruProvider,
  parseFDownIsuruResponse,
  type FDownIsuruProviderOptions,
  type FDownIsuruContentType,
  type FDownIsuruDiagnosticEvent,
  type FDownIsuruDiagnosticPhase
} from "./adapters/fdown-isuru";
export { SaveFromInsProvider, type SaveFromInsProviderOptions } from "./adapters/savefromins";
export { SnapInstaProvider, type SnapInstaProviderOptions } from "./adapters/snapinsta";
export {
  SnapTikMonsterProvider,
  type SnapTikMonsterProviderOptions
} from "./adapters/snaptik-monster";
export { TikVidProvider, type TikVidProviderOptions } from "./adapters/tikvid";
export { TikCDProvider, type TikCDProviderOptions } from "./adapters/tikcd";
export {
  CobaltProvider,
  parseCobaltResponse,
  parseCobaltPlatformConfiguration,
  COBALT_SUCCESS_MODES,
  type CobaltProviderOptions,
  type CobaltPlatformConfiguration,
  type CobaltSuccessMode,
  type ParsedCobaltResponse,
  type CobaltDiagnosticEvent,
  type CobaltDiagnosticPhase
} from "./adapters/cobalt";
export {
  resolveTikTokThumbnail,
  reviewedTikTokThumbnailUrl,
  type TikTokThumbnailDiagnosticEvent,
  type TikTokThumbnailOptions,
  type TikTokThumbnailPhase,
  type TikTokThumbnailStatus
} from "./adapters/tiktok-thumbnail";
export {
  assessCobaltOkruQualification,
  assessCurrentCobaltOkruQualification,
  COBALT_OKRU_QUALIFICATION_EVIDENCE,
  CobaltOkruQualificationAssessmentSchema,
  CobaltOkruQualificationEvidenceSchema,
  CobaltOkruQualificationFailureSchema,
  CobaltOkruQualificationStatusSchema,
  type CobaltOkruQualificationAssessment,
  type CobaltOkruQualificationEvidence,
  type CobaltOkruQualificationFailure,
  type CobaltOkruQualificationStatus
} from "./cobalt-okru-qualification";
export {
  assessCobaltPlatformQualification,
  CobaltCapabilityFailureSchema,
  CobaltCapabilityResponseModeSchema,
  CobaltCapabilityStatusSchema,
  CobaltDeliveryTopologySchema,
  CobaltOriginHairpinStatusSchema,
  CobaltPlatformQualificationAssessmentSchema,
  CobaltPlatformQualificationEvidenceSchema,
  mapCobaltRuntimeServicesToPlatforms,
  parseCobaltRuntimeServices,
  type CobaltCapabilityFailure,
  type CobaltCapabilityResponseMode,
  type CobaltCapabilityStatus,
  type CobaltDeliveryTopology,
  type CobaltOriginHairpinStatus,
  type CobaltPlatformQualificationAssessment,
  type CobaltPlatformQualificationEvidence
} from "./cobalt-capability-matrix";
export {
  assessCurrentCobaltVimeoPinterestQualification,
  COBALT_VIMEO_PINTEREST_BATCH,
  COBALT_VIMEO_PINTEREST_QUALIFICATION_EVIDENCE
} from "./cobalt-vimeo-pinterest-qualification";
export {
  assessCurrentCobaltCorePlatformQualification,
  COBALT_CORE_PLATFORM_BATCH,
  COBALT_CORE_PLATFORM_QUALIFICATION_EVIDENCE
} from "./cobalt-core-platform-qualification";
export {
  assessCurrentCobaltPlannedPlatformQualification,
  COBALT_PLANNED_PLATFORM_BATCH,
  COBALT_PLANNED_PLATFORM_QUALIFICATION_EVIDENCE
} from "./cobalt-planned-platform-qualification";
export {
  SocialDownloaderProvider,
  parseSocialDownloaderResponse,
  parseSocialDownloaderPlatformConfiguration,
  type SocialDownloaderProviderOptions,
  type SocialDownloaderPlatformConfiguration,
  type SocialDownloaderDiagnosticEvent,
  type SocialDownloaderDiagnosticPhase,
  type SocialDownloaderContentType
} from "./adapters/socialdownloader";
export {
  PinterestVideoDownloaderProvider,
  parsePinterestVideoDownloaderResponse,
  type PinterestVideoDownloaderProviderOptions
} from "./adapters/pinterest-videodownloader";
export {
  VidDownProvider,
  parseVidDownResponse,
  type VidDownProviderOptions,
  type VidDownChallengeReason,
  type VidDownDiagnosticEvent,
  type VidDownDiagnosticPhase,
  type VidDownContentType
} from "./adapters/viddown";
export {
  VidomonProvider,
  createVidomonHash,
  extractVidomonToken,
  parseVidomonResponse,
  type VidomonProviderOptions,
  type VidomonDiagnosticEvent,
  type VidomonDiagnosticPhase,
  type VidomonContentType
} from "./adapters/vidomon";
export { LocoLoaderProvider, createLocoLoaderKey, parseLocoLoaderResponse, type LocoLoaderProviderOptions } from "./adapters/locoloader";
export {
  GetXHamsterProvider,
  parseGetXHamsterResponse,
  type GetXHamsterProviderOptions
} from "./adapters/getxhamster";
export {
  SnapYTProvider,
  extractSnapYTNonce,
  parseSnapYTAjaxResponse,
  parseSnapYTResultPage,
  type SnapYTContentType,
  type SnapYTDiagnosticEvent,
  type SnapYTDiagnosticPhase,
  type SnapYTFormatKind,
  type SnapYTProviderOptions
} from "./adapters/snapyt";
export {
  NoAdsDLProvider,
  parseNoAdsVideoInfo,
  parseNoAdsJobResponse,
  reviewedNoAdsDirectUrl,
  reviewedNoAdsThumbnailUrl,
  type NoAdsDLProviderOptions,
  type NoAdsFormatOffer,
  type NoAdsVideoInfo,
  type NoAdsJobState,
  type NoAdsDiagnosticEvent,
  type NoAdsDiagnosticPhase,
  type NoAdsFormatSchema,
  type NoAdsThumbnailStatus,
  type NoAdsContentType
} from "./adapters/noadsdl";
export { instagramReelUrl, isOkVideo, isXArtifactUrl, isYtDlpDeliveryCapability, type YtDlpDeliveryCapability } from "@tikdd/contracts";
export { YtDlpIsolatedProvider, type YtDlpIsolatedProviderOptions } from "./adapters/ytdlp-isolated";
export {
  NineXBuddyProvider,
  createNineXBuddyAuthToken,
  isNineXBuddyLandingChallenge,
  parseNineXBuddyResponse,
  type NineXBuddyDiagnosticEvent,
  type NineXBuddyDiagnosticPhase,
  type NineXBuddyProviderOptions
} from "./adapters/nine-x-buddy";
export {
  MemoryLocoLoaderRequestBudget,
  type LocoLoaderBudgetPermit,
  type LocoLoaderRequestBudget,
  type MemoryLocoLoaderRequestBudgetOptions
} from "./locoloader-budget";
export {
  SocialDownloaderRequestBudget,
  type SocialDownloaderBudgetPermit,
  type SocialDownloaderRequestBudgetOptions
} from "./socialdownloader-budget";
export { ProviderCanaryConfigSchema, selectProviderCanaries, selectScheduledProviderCanaries } from "./canary-config";
export {
  SSSTwitterProvider,
  type SSSTwitterProviderOptions,
  type SSSTwitterQualificationEvidence
} from "./adapters/ssstwitter";
export {
  SSSTWITTER_DIAGNOSTIC_TRACE_EVENT,
  SSSTwitterDiagnosticTrace,
  createSSSTwitterDiagnosticTraceFromEnvironment,
  loadSSSTwitterDiagnosticTraceConfiguration,
  type SSSTwitterDiagnosticStage,
  type SSSTwitterDiagnosticTraceConfiguration,
  type SSSTwitterDiagnosticTraceEvent,
  type SSSTwitterDiagnosticTraceSink
} from "./ssstwitter-diagnostic";
export {
  TwitterSaverProvider,
  type TwitterSaverProviderOptions
} from "./adapters/twitter-saver";
export {
  FREE_PROVIDER_MIN_FAILURE_FIXTURES,
  FreeProviderCandidateSchema,
  FreeProviderQualificationReasonSchema,
  FreeProviderQualificationResultSchema,
  FreeProviderQualificationStatusSchema,
  qualifyFreeProviderCandidate,
  type FreeProviderCandidate,
  type FreeProviderQualificationReason,
  type FreeProviderQualificationResult,
  type FreeProviderQualificationStatus
} from "./free-provider-qualification";
export {
  FREE_PROVIDER_PORTFOLIO,
  qualifyFreeProviderPortfolio
} from "./free-provider-portfolio";
export {
  OKRU_DELIVERY_POC_EVIDENCE,
  OKRU_PROVIDER_BATCH_2_EVIDENCE,
  OkruBatchAssessmentSchema,
  OkruBatchEvidenceSchema,
  OkruDeliveryAssessmentSchema,
  OkruDeliveryFailureSchema,
  OkruProviderEvidenceSchema,
  OkruTechnicalQualificationStatusSchema,
  assessOkruBatch2Portfolio,
  assessOkruBatchEvidence,
  assessOkruDeliveryEvidence,
  assessOkruDeliveryPortfolio,
  type OkruBatchAssessment,
  type OkruBatchEvidence,
  type OkruDeliveryAssessment,
  type OkruDeliveryFailure,
  type OkruProviderEvidence,
  type OkruTechnicalQualificationStatus
} from "./okru-delivery-qualification";

export interface ResolveInput {
  deadlineAt?: number;
  onFallback?: () => void;
  taskId: string;
  sourceUrl: string;
  canonicalUrl: string;
  platform: Platform;
  signal?: AbortSignal;
}

export type ProviderPlatformCapability = ProviderPlatformCapabilityContract;
export type ProviderManifest = ProviderManifestContract;
export type {
  ProviderCircuitKey,
  ProviderRoutingHealthSnapshot as ProviderHealthSnapshot,
  ProviderRoutingHealthSource as ProviderHealthSource
} from "@tikdd/routing-health";

export interface ResolverProvider {
  readonly manifest: ProviderManifest;
  resolve(input: ResolveInput): Promise<ProviderResolution>;
}

export type ProviderCircuitState = "closed" | "open" | "half-open";

class NeutralProviderHealthSource implements ProviderRoutingHealthSource {
  async get(_key: ProviderCircuitKey): Promise<ProviderRoutingHealthSnapshot> {
    return {
      state: "closed",
      successRate: 0,
      latencyP95Ms: 0,
      insufficientData: true,
      openUntil: null,
      calculatedAt: new Date().toISOString(),
      accessFrictionRate: null
    };
  }

  async acquireProbe(_key: ProviderCircuitKey): Promise<boolean> {
    return false;
  }
}

export interface ProviderRoutingResult {
  resolution: ProviderResolution;
  attempts: readonly ProviderAttempt[];
}

export interface ProviderConcurrencyPermit {
  release(): Promise<void>;
}

export interface ProviderConcurrencySource {
  acquire(key: ProviderCircuitKey, maximumLimitOverride?: number): Promise<ProviderConcurrencyPermit | null>;
}

export interface ProviderPreferencePolicy {
  orderedProviderIds: readonly string[];
  trafficShares?: readonly { providerId: string; shareBps: number }[];
  concurrencyCaps: readonly { providerId: string; limit: number }[];
}

export interface ProviderPreferenceSource {
  get(platform: Platform, region: RegionId): Promise<ProviderPreferencePolicy | null>;
}

class UnlimitedProviderConcurrencySource implements ProviderConcurrencySource {
  async acquire(_key: ProviderCircuitKey): Promise<ProviderConcurrencyPermit> {
    return { async release() {} };
  }
}

interface RankedProvider {
  provider: ResolverProvider;
  capability: ProviderPlatformCapability;
  score: number;
  successRate: number;
  p95LatencyMs: number;
  circuitKey: ProviderCircuitKey;
  requiresProbe: boolean;
  concurrencyLimitOverride: number | undefined;
}

interface RankingResult {
  ranked: RankedProvider[];
  manifestEligibleCount: number;
  rolloutEligibleCount: number;
  rolloutControlUnavailable: boolean;
}

export interface ProviderRouterOptions {
  region?: RegionId;
  maxAttempts?: number;
  healthSource?: ProviderRoutingHealthSource;
  rolloutSource?: ProviderRolloutSource;
  concurrencySource?: ProviderConcurrencySource;
  preferenceSource?: ProviderPreferenceSource;
  production?: boolean;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function trafficBucket(taskId: string, platform: Platform, region: RegionId): number {
  const digest = createHash("sha256")
    .update(`tikdd-provider-share-v1\0${taskId}\0${platform}\0${region}`)
    .digest();
  return digest.readUInt32BE(0) % 10_000;
}

function distributeFirstChoice(
  ranked: RankedProvider[],
  preference: ProviderPreferencePolicy | null,
  taskId: string,
  platform: Platform,
  region: RegionId
): RankedProvider[] {
  if (!preference || !preference.trafficShares?.length || ranked.length < 2) return ranked;
  const eligible = new Map(ranked.map((candidate) => [candidate.provider.manifest.id, candidate]));
  const shares = preference.trafficShares.filter(({ providerId }) => eligible.has(providerId));
  const total = shares.reduce((sum, item) => sum + item.shareBps, 0);
  if (shares.length === 0 || total <= 0) return ranked;
  const bucket = trafficBucket(taskId, platform, region) % total;
  let boundary = 0;
  const selected = shares.find((item) => {
    boundary += item.shareBps;
    return bucket < boundary;
  });
  if (!selected) return ranked;
  const index = ranked.findIndex(({ provider }) => provider.manifest.id === selected.providerId);
  if (index <= 0) return ranked;
  return [ranked[index]!, ...ranked.slice(0, index), ...ranked.slice(index + 1)];
}

function normalizeProviderError(error: unknown): ProviderError {
  if (error instanceof ProviderError) {
    return error;
  }

  return new ProviderError(
    "The provider failed unexpectedly.",
    "internal_error",
    true,
    true
  );
}

export class ProviderRouter {
  private readonly region: RegionId;
  private readonly maxAttempts: number;
  private readonly healthSource: ProviderRoutingHealthSource;
  private readonly rolloutSource: ProviderRolloutSource;
  private readonly concurrencySource: ProviderConcurrencySource;
  private readonly production: boolean;
  private readonly preferenceSource: ProviderPreferenceSource | null;

  constructor(
    private readonly providers: readonly ResolverProvider[],
    options: ProviderRouterOptions = {}
  ) {
    const providerIds = new Set<string>();
    for (const provider of providers) {
      ProviderManifestSchema.parse(provider.manifest);
      if (providerIds.has(provider.manifest.id)) {
        throw new Error(`Duplicate provider id: ${provider.manifest.id}`);
      }
      providerIds.add(provider.manifest.id);
    }
    this.region = RegionIdSchema.parse(options.region ?? "global");
    this.maxAttempts = options.maxAttempts ?? 4;
    this.healthSource = options.healthSource ?? new NeutralProviderHealthSource();
    this.production = options.production ?? process.env.NODE_ENV === "production";
    this.rolloutSource =
      options.rolloutSource ?? new StaticRolloutSource(!this.production, !this.production);
    this.concurrencySource =
      options.concurrencySource ?? new UnlimitedProviderConcurrencySource();
    this.preferenceSource = options.preferenceSource ?? null;
  }

  getProviderCountsByPlatform(): ReadonlyMap<Platform, number> {
    const counts = new Map<Platform, number>();
    for (const provider of this.providers) {
      if (!provider.manifest.enabled) {
        continue;
      }
      for (const capability of provider.manifest.platforms) {
        counts.set(capability.platform, (counts.get(capability.platform) ?? 0) + 1);
      }
    }
    return counts;
  }

  // Read-only preview. Never reserve concurrency or acquire a half-open lease.
  async availability(platform: Platform): Promise<import("@tikdd/contracts").Availability> {
    const denied = new Set<string>();
    const result = await this.rank("tsk_00000000000000000000000000000000",platform,denied);
    const healthy = result.ranked.filter(candidate => !candidate.requiresProbe).length;
    if (healthy) return healthy < result.rolloutEligibleCount ? "degraded" : "available";
    if (result.rolloutControlUnavailable || result.ranked.length ||
        [...denied].some(reason => !["matching_deny","no_matching_rule","automatic_guard_denied"].includes(reason))) return "unknown";
    if (result.rolloutEligibleCount || denied.has("automatic_guard_denied")) return "unavailable";
    return denied.has("matching_deny") ? "paused" : "planned";
  }

  private async rank(taskId: string, platform: Platform, denied?: Set<string>): Promise<RankingResult> {
    const ranked: RankedProvider[] = [];
    let manifestEligibleCount = 0;
    let rolloutEligibleCount = 0;
    let rolloutControlUnavailable = false;
    let preference: ProviderPreferencePolicy | null = null;
    try { preference = await this.preferenceSource?.get(platform, this.region) ?? null; } catch { preference = null; }
    const preferencePositions = new Map(preference?.orderedProviderIds.map((id,index)=>[id,index]) ?? []);

    for (const provider of this.providers) {
      const { manifest } = provider;
      const capability = manifest.platforms.find((item) => item.platform === platform);
      const regionMatches = manifest.regions.includes("*") || manifest.regions.includes(this.region);

      if (!manifest.enabled || !capability || !regionMatches) {
        continue;
      }
      manifestEligibleCount += 1;
      if (this.production && (manifest.kind === "mock" || capability.deliveryModes.length === 0)) {
        continue;
      }
      let rollout;
      try {
        rollout = await this.rolloutSource.decide({
          taskId,
          providerId: manifest.id,
          providerKind: manifest.kind,
          platform,
          region: this.region
        });
      } catch {
        rolloutControlUnavailable = true;
        continue;
      }
      if (!rollout.allowed) {
        denied?.add(rollout.reason);
        if (rollout.reason === "control_unavailable" || rollout.reason === "stale_snapshot") {
          rolloutControlUnavailable = true;
        }
        continue;
      }
      rolloutEligibleCount += 1;

      const circuitKey: ProviderCircuitKey = {
        providerId: manifest.id,
        platform,
        region: this.region
      };
      const health = await this.healthSource.get(circuitKey);

      let requiresProbe = false;
      if (health.state !== "closed") {
        const cooldownElapsed =
          health.state === "half-open" ||
          (health.openUntil !== null && new Date(health.openUntil).getTime() <= Date.now());
        if (!cooldownElapsed) {
          continue;
        }
        requiresProbe = true;
      }

      const successRate = clamp(health.successRate, 0, 1);
      const position=preferencePositions.get(manifest.id);
      const p95LatencyMs = Math.max(health.latencyP95Ms, 0);
      const score = effectiveRouteScore({
        providerId: manifest.id,
        basePriority: capability.priority,
        costWeight: manifest.costWeight,
        preferencePosition: position ?? null,
        manualOrderSize: preferencePositions.size,
        successRateBps: successRate * 10_000,
        p95LatencyMs,
        accessFrictionRateBps: health.insufficientData || health.accessFrictionRate == null
          ? null
          : health.accessFrictionRate * 10_000
      });
      const concurrencyLimitOverride=preference?.concurrencyCaps.find(({providerId})=>providerId===manifest.id)?.limit;
      ranked.push({ provider, capability, score, successRate, p95LatencyMs, circuitKey, requiresProbe, concurrencyLimitOverride });
    }

    const ordered = rankEffectiveRoutes(ranked.map((candidate) => ({
      providerId: candidate.provider.manifest.id,
      basePriority: candidate.capability.priority,
      costWeight: candidate.provider.manifest.costWeight,
      preferencePosition: preferencePositions.get(candidate.provider.manifest.id) ?? null,
      manualOrderSize: preferencePositions.size,
      successRateBps: candidate.successRate * 10_000,
      p95LatencyMs: candidate.p95LatencyMs,
      candidate
    }))).map(({ input }) => input.candidate);
    return {
      ranked: distributeFirstChoice(ordered, preference, taskId, platform, this.region),
      manifestEligibleCount,
      rolloutEligibleCount,
      rolloutControlUnavailable
    };
  }

  async resolve(input: ResolveInput): Promise<ProviderRoutingResult> {
    const ranking = await this.rank(input.taskId, input.platform);
    const ranked = ranking.ranked;
    if (ranked.length === 0) {
      if (
        ranking.manifestEligibleCount > 0 &&
        ranking.rolloutEligibleCount === 0 &&
        !ranking.rolloutControlUnavailable
      ) {
        throw new ProviderRoutingError(
          "This platform is not currently available.",
          "provider_unavailable",
          false,
          []
        );
      }
      throw new NoProviderAvailableError(input.platform);
    }

    const attempts: ProviderAttempt[] = [];

    for (const candidate of ranked) {
      if (attempts.length >= this.maxAttempts) {
        break;
      }
      const startedAt = new Date();
      const timeoutSignal = AbortSignal.timeout(candidate.provider.manifest.timeoutMs);
      const signal = input.signal
        ? AbortSignal.any([input.signal, timeoutSignal])
        : timeoutSignal;
      let permit: ProviderConcurrencyPermit | null;
      try {
        permit = await this.concurrencySource.acquire(candidate.circuitKey, candidate.concurrencyLimitOverride);
      } catch {
        permit = null;
      }
      if (!permit) {
        continue;
      }
      if (candidate.requiresProbe) {
        let probeAcquired = false;
        try {
          probeAcquired = await this.healthSource.acquireProbe(candidate.circuitKey);
        } catch {
          probeAcquired = false;
        }
        if (!probeAcquired) {
          await permit.release().catch(() => undefined);
          continue;
        }
      }

      try {
        if (input.deadlineAt !== undefined || attempts.length) signal.throwIfAborted();
        if (attempts.length) input.onFallback?.();
        const rawResolution = await candidate.provider.resolve({ ...input, signal });
        let resolution: ProviderResolution;
        try {
          resolution = (this.production
            ? CompleteProviderResolutionSchema
            : ProviderResolutionSchema).parse(rawResolution);
          if (
            resolution.result.source.platform !== input.platform ||
            resolution.result.provenance.provider !== candidate.provider.manifest.id ||
            resolution.candidates.some(({ mode }) => !candidate.capability.deliveryModes.includes(mode))
          ) {
            throw new Error("The normalized result is outside the declared Provider capability.");
          }
        } catch {
          throw new ProviderError(
            "The provider returned an invalid normalized result.",
            "invalid_result",
            true,
            true
          );
        }

        const finishedAt = new Date();
        attempts.push({
          providerId: candidate.provider.manifest.id,
          providerKind: candidate.provider.manifest.kind,
          platform: input.platform,
          region: this.region,
          priority: candidate.capability.priority,
          routeScore: candidate.score,
          status: "succeeded",
          failureCode: null,
          retryable: null,
          fallbackAllowed: null,
          startedAt: startedAt.toISOString(),
          finishedAt: finishedAt.toISOString(),
          durationMs: Math.max(0, finishedAt.getTime() - startedAt.getTime())
        });
        return { resolution, attempts };
      } catch (error) {
        const routeDeadlineReached = input.signal?.aborted ?? false;
        const explicitProviderError = error instanceof ProviderError;
        const normalizedError = signal.aborted && !explicitProviderError
          ? new ProviderError("The provider timed out.", "provider_timeout", true, true)
          : normalizeProviderError(error);
        const finishedAt = new Date();
        attempts.push({
          providerId: candidate.provider.manifest.id,
          providerKind: candidate.provider.manifest.kind,
          platform: input.platform,
          region: this.region,
          priority: candidate.capability.priority,
          routeScore: candidate.score,
          status: "failed",
          failureCode: normalizedError.failureCode,
          retryable: normalizedError.retryable,
          fallbackAllowed: normalizedError.fallbackAllowed,
          startedAt: startedAt.toISOString(),
          finishedAt: finishedAt.toISOString(),
          durationMs: Math.max(0, finishedAt.getTime() - startedAt.getTime())
        });

        if (routeDeadlineReached) {
          throw new ProviderRoutingError(
            explicitProviderError
              ? normalizedError.message
              : "The provider routing deadline was reached.",
            explicitProviderError ? normalizedError.failureCode : "provider_timeout",
            explicitProviderError ? normalizedError.retryable : true,
            attempts
          );
        }

        if (!normalizedError.fallbackAllowed) {
          throw new ProviderRoutingError(
            normalizedError.message,
            normalizedError.failureCode,
            normalizedError.retryable,
            attempts
          );
        }
      } finally {
        await permit.release().catch(() => undefined);
      }
    }

    const lastAttempt = attempts.at(-1);
    throw new ProviderRoutingError(
      `All eligible providers failed for ${input.platform}.`,
      lastAttempt?.failureCode ?? "provider_unavailable",
      lastAttempt?.retryable ?? true,
      attempts
    );
  }
}

export class MockProvider implements ResolverProvider {
  readonly manifest: ProviderManifest;

  constructor(platforms: readonly Platform[] = ["tiktok", "youtube", "x"]) {
    this.manifest = {
      id: "development-mock",
      displayName: "Development mock",
      kind: "mock",
      enabled: true,
      regions: ["*"],
      timeoutMs: 5_000,
      costWeight: 0,
      platforms: platforms.map((platform) => ({
        platform,
        priority: 10,
        deliveryModes: [],
        verificationStatus: "fixture_verified"
      }))
    };
  }

  async resolve(input: ResolveInput): Promise<ProviderResolution> {
    if (process.env.NODE_ENV === "production") {
      throw new ProviderError(
        "The mock provider cannot run in production.",
        "provider_unavailable",
        false,
        true
      );
    }

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, 350);
      input.signal?.addEventListener(
        "abort",
        () => {
          clearTimeout(timer);
          reject(input.signal?.reason ?? new Error("Provider request aborted."));
        },
        { once: true }
      );
    });

    const mediaId = createHash("sha256").update(input.canonicalUrl).digest("hex").slice(0, 16);

    const result: ResolveResult = ResolveResultSchema.parse({
      schemaVersion: "1.0",
      source: {
        platform: input.platform,
        canonicalUrl: input.canonicalUrl
      },
      media: {
        id: mediaId,
        title: "Development provider result",
        author: null,
        thumbnailUrl: null,
        durationSeconds: null,
        isLive: false
      },
      formats: [
        {
          id: `fmt_${mediaId}_source`,
          container: "mp4",
          mimeType: "video/mp4",
          quality: "Source quality",
          width: null,
          height: null,
          fps: null,
          bitrateKbps: null,
          estimatedBytes: null,
          videoCodec: null,
          audioCodec: null,
          hasVideo: true,
          hasAudio: true
        }
      ],
      provenance: {
        provider: this.manifest.id,
        kind: this.manifest.kind,
        cacheHit: false,
        resolvedAt: new Date().toISOString()
      },
      warnings: ["Development-only result. No real media has been fetched."]
    });
    return ProviderResolutionSchema.parse({ result, candidates: [] });
  }
}
