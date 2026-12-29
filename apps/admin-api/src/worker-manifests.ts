import { type ProviderManifest, WorkerManifestsSchema, WORKER_MANIFEST_TTL_MS } from "@tikdd/contracts";

export function workerInventory(raw: string | null, deployment: string, region: string,
  catalog: readonly ProviderManifest[], now: number) {
  const unavailable = {expiresAt:0, manifests: catalog.map(item => ({...item,enabled:false}))};
  if (!raw || raw.length > 256_000) return unavailable;
  try {
    const snapshot = WorkerManifestsSchema.parse(JSON.parse(raw));
    const expiresAt = snapshot.observedAt + WORKER_MANIFEST_TTL_MS;
    if (snapshot.deployment !== deployment || snapshot.region !== region ||
        snapshot.observedAt > now || expiresAt <= now) return unavailable;
    const actual = new Map(snapshot.manifests.map(item => [item.id,item]));
    return {expiresAt,manifests: [
      ...snapshot.manifests,
      ...unavailable.manifests.filter(item => !actual.has(item.id))
    ]};
  } catch {
    return unavailable;
  }
}
