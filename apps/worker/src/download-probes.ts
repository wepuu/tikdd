import { randomUUID } from "node:crypto";
import { detectPlatform } from "@tikdd/platform";
import { ProviderRouter, ProviderRoutingError, type ProviderRouterOptions, type ResolverProvider } from "@tikdd/providers";
import type { TaskRepository } from "@tikdd/persistence";
import type { CircuitSnapshot, RedisCircuitStore } from "@tikdd/routing-health";
import type Redis from "ioredis";

const routes = {
  x: "ytdlp-isolated", tiktok: "tikcd", youtube: "noadsdl", facebook: "fdown-isuru"
} as const;

export function parseProbeSamples(input: string) {
  const values: unknown = JSON.parse(input);
  if (!Array.isArray(values) || values.length > 4) throw new Error("Invalid probe sample list.");
  const seen = new Set<string>();
  return values.map(value => {
    if (typeof value !== "string" || value.length > 256 || !value.startsWith("https://")) {
      throw new Error("Invalid probe sample.");
    }
    const {platform, canonicalUrl} = detectPlatform(value);
    if (!Object.hasOwn(routes, platform) || seen.has(platform) || canonicalUrl !== value) {
      throw new Error("Expected a distinct canonical probe URL for a reviewed platform.");
    }
    seen.add(platform);
    return {platform, providerId:routes[platform as keyof typeof routes], url:canonicalUrl};
  });
}

export function probeMode(snapshot: CircuitSnapshot | null, now: number) {
  if (!snapshot) return "idle";
  if (snapshot.state === "closed") return snapshot.sampleCount ? null : "idle";
  if (snapshot.openUntil && Date.parse(snapshot.openUntil) > now) return null;
  if (snapshot.probeLeaseExpiresAt && Date.parse(snapshot.probeLeaseExpiresAt) > now) return null;
  return "recovery";
}

interface ProbeOptions {
  samples: ReturnType<typeof parseProbeSamples>;
  providers: ResolverProvider[];
  routing: ProviderRouterOptions;
  store: Pick<RedisCircuitStore,"getSnapshot">;
  tasks: Pick<TaskRepository,"recordRecoveryProbe">;
  redis: Pick<Redis,"set">;
  deployment: string;
  youtubeBackup?: boolean;
  busy?: () => Promise<boolean>;
}

// One reservation per route across all replicas. Each tick tries at most one route.
// The normal router checks rollout, concurrency, capability and half-open lease.
export async function probeOnce(options: ProbeOptions) {
  const {samples, routing, providers, store, redis, deployment, tasks} = options;
  if (!routing.production || !routing.rolloutSource || !routing.healthSource || !routing.region) return;
  if (await options.busy?.()) return;
  const prefix = `tikdd:download-probe:v1:${deployment}:${routing.region}`;
  const due = [];
  const youtube = samples.find(sample=>sample.platform==="youtube");
  const targets = youtube && options.youtubeBackup
    ? [...samples,{...youtube,providerId:"ytdlp-isolated" as const}] : samples;
  for (const sample of targets) {
    const provider = providers.find(p => p.manifest.id === sample.providerId && p.manifest.enabled);
    if (!provider) continue;
    const snapshot = await store.getSnapshot({providerId:sample.providerId,platform:sample.platform,region:routing.region});
    const mode = probeMode(snapshot, Date.now());
    if (mode) due.push({sample, provider, mode});
  }
  for (const {sample,provider,mode} of due.sort((a,b) => Number(a.mode==="idle") - Number(b.mode==="idle"))) {
    const backup = sample.platform==="youtube" && sample.providerId==="ytdlp-isolated";
    const key = `${prefix}:${sample.platform}${backup?":backup":""}:${mode}`;
    const ttl = mode === "idle" ? 86400 : 1800;
    if (!await redis.set(key, "1", "EX", ttl, "NX")) continue;
    const taskId = "tsk_" + randomUUID().replaceAll("-", "");
    const router = new ProviderRouter([provider], {...routing, maxAttempts:1});
    try {
      const result = await router.resolve({taskId, platform:sample.platform,sourceUrl:sample.url,
        canonicalUrl:sample.url,...(backup?{deadlineAt:Date.now()+60_000}:{}),
        signal:AbortSignal.timeout(backup?60_000:25_000)});
      const attempt = result.attempts[0];
      if (attempt) await tasks.recordRecoveryProbe({...attempt,taskId});
    } catch (error) {
      if (!(error instanceof ProviderRoutingError)) throw error;
      const attempt = error.attempts[0];
      if (attempt) await tasks.recordRecoveryProbe({...attempt,taskId});
    }
    return;
  }
}

export function startDownloadProbes(options: ProbeOptions) {
  let busy = false;
  const timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try { await probeOnce(options); }
    catch { process.stderr.write("Download probe skipped or unavailable.\n"); }
    finally { busy = false; }
  }, 5 * 60_000);
  timer.unref();
  return timer;
}
