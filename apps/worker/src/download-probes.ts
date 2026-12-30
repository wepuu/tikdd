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
}

// One reservation per route across all replicas. Each tick tries at most one route.
// The normal router checks rollout, concurrency, capability and half-open lease.
export async function probeOnce(options: ProbeOptions) {
  const {samples, routing, providers, store, redis, deployment, tasks} = options;
  if (!routing.production || !routing.rolloutSource || !routing.healthSource || routing.region !== "nl") return;
  const prefix = `tikdd:download-probe:v1:${deployment}:nl`;
  const due = [];
  for (const sample of samples) {
    const provider = providers.find(p => p.manifest.id === sample.providerId && p.manifest.enabled);
    if (!provider) continue;
    const snapshot = await store.getSnapshot({providerId:sample.providerId,platform:sample.platform,region:"nl"});
    const mode = probeMode(snapshot, Date.now());
    if (mode) due.push({sample, provider, mode});
  }
  for (const {sample,provider,mode} of due.sort((a,b) => Number(a.mode==="idle") - Number(b.mode==="idle"))) {
    const key = `${prefix}:${sample.platform}:${mode}`;
    const ttl = mode === "idle" ? 86400 : 1800;
    if (!await redis.set(key, "1", "EX", ttl, "NX")) continue;
    const taskId = "tsk_" + randomUUID().replaceAll("-", "");
    const router = new ProviderRouter([provider], {...routing, maxAttempts:1});
    try {
      const result = await router.resolve({taskId, platform:sample.platform,sourceUrl:sample.url,
        canonicalUrl:sample.url,signal:AbortSignal.timeout(25_000)});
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
