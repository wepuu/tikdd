import {
  loadResolveQueueName,
  availabilityKey, workerManifestKey, WorkerManifestsSchema, WORKER_MANIFEST_TTL_MS,
  RegionIdSchema,
  ResolveJobDataSchema,
  type ResolveJobData
} from "@tikdd/contracts";
import { assertInternalStartup, getInternalRuntimeWindowEnd } from "@tikdd/deployment-preflight";
import {
  RedisAdmissionStore,
  loadAdmissionControlConfiguration
} from "@tikdd/admission-control";
import {
  createDatabasePool,
  AdminRoutePolicyRepository,
  PilotControlRepository,
  RolloutRuleRepository,
  TaskRepository
} from "@tikdd/persistence";
import { listPlatformDefinitions } from "@tikdd/platform";
import {
  DLPandaProvider,
  FDownIsuruProvider,
  MockProvider,
  ProviderRouter,
  PinterestVideoDownloaderProvider,
  SaveFromInsProvider,
  SnapInstaProvider,
  SnapTikMonsterProvider,
  SocialDownloaderProvider,
  TikCDProvider,
  SSSTwitterProvider,
  TikVidProvider,
  TwitterSaverProvider,
  VidDownProvider,
  LocoLoaderProvider,
  NineXBuddyProvider,
  GetXHamsterProvider,
  SnapYTProvider,
  NoAdsDLProvider,
  CobaltProvider,
  YtDlpIsolatedProvider,
  createSSSTwitterDiagnosticTraceFromEnvironment,
  type FDownIsuruDiagnosticEvent,
  type ResolverProvider
} from "@tikdd/providers";
import {
  RedisCircuitStore,
  RedisProviderRoutingHealthSource
} from "@tikdd/routing-health";
import { parseProbeSamples, startDownloadProbes } from "./download-probes";
import type { ProviderRouterOptions } from "@tikdd/providers";
import { Worker } from "bullmq";
import Redis from "ioredis";
import { RedisRoutePolicyStore, RuntimeRoutePolicySource } from "@tikdd/route-policy";
import { createCandidateCipherFromEnvironment } from "./candidates";
import {
  loadProviderHealthConfiguration,
  startHealthRefreshLoop,
  type HealthRefreshLoop
} from "./health";
import {
  createRolloutRuntime,
  loadRolloutConfiguration
} from "./rollout";
import { loadSSSTwitterActivationConfiguration } from "./provider-activation";
import { loadSaveFromInsActivationConfiguration } from "./savefromins-activation";
import { loadSnapTikActivationConfiguration } from "./snaptik-activation";
import { loadSnapInstaActivationConfiguration } from "./snapinsta-activation";
import { loadTikVidActivationConfiguration } from "./tikvid-activation";
import { loadTikCDActivationConfiguration } from "./tikcd-activation";
import { loadFDownIsuruActivationConfiguration } from "./fdown-isuru-activation";
import { loadSocialDownloaderActivationConfiguration } from "./socialdownloader-activation";
import { loadPinterestVideoDownloaderActivationConfiguration } from "./pinterest-videodownloader-activation";
import { loadVidDownActivationConfiguration } from "./viddown-activation";
import { loadLocoLoaderActivationConfiguration } from "./locoloader-activation";
import { loadNineXBuddyActivationConfiguration } from "./nine-x-buddy-activation";
import { loadGetXHamsterActivationConfiguration } from "./getxhamster-activation";
import { loadSnapYTActivationConfiguration } from "./snapyt-activation";
import { loadNoAdsDLActivationConfiguration } from "./noadsdl-activation";
import { loadCobaltActivationConfiguration } from "./cobalt-activation";
import { loadYtDlpActivationConfiguration } from "./ytdlp-activation";
import { RedisLocoLoaderRequestBudget } from "./locoloader-budget";
import { handleExhaustedResolveJob, processResolveJob } from "./resolve-job-processor";

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:16379";
const enableMockProvider = (process.env.ENABLE_MOCK_PROVIDER ?? "true") === "true";
const enableTwitterSaverProvider =
  (process.env.ENABLE_TWITTERSAVER_PROVIDER ?? "false") === "true";
const enableDLPandaProvider = (process.env.ENABLE_DLPANDA_PROVIDER ?? "false") === "true";
const twitterSaverTermsApproved =
  (process.env.TWITTERSAVER_TERMS_APPROVED ?? "false") === "true";
const dlPandaTermsApproved = (process.env.DLPANDA_TERMS_APPROVED ?? "false") === "true";
const ssstwitterActivation = loadSSSTwitterActivationConfiguration();
const savefrominsActivation = loadSaveFromInsActivationConfiguration();
const snaptikActivation = loadSnapTikActivationConfiguration();
const tikvidActivation = loadTikVidActivationConfiguration();
const tikcdActivation = loadTikCDActivationConfiguration();
const snapinstaActivation = loadSnapInstaActivationConfiguration();
const fdownIsuruActivation = loadFDownIsuruActivationConfiguration();
const socialDownloaderActivation = loadSocialDownloaderActivationConfiguration();
const pinterestVideoDownloaderActivation = loadPinterestVideoDownloaderActivationConfiguration();
const vidDownActivation = loadVidDownActivationConfiguration();
const locoLoaderActivation = loadLocoLoaderActivationConfiguration();
const nineXBuddyActivation = loadNineXBuddyActivationConfiguration();
const getXHamsterActivation = loadGetXHamsterActivationConfiguration();
const snapYTActivation = loadSnapYTActivationConfiguration();
const noAdsDLActivation = loadNoAdsDLActivationConfiguration();
const cobaltActivation = loadCobaltActivationConfiguration();
const ytdlpActivation = loadYtDlpActivationConfiguration();
const concurrency = Number.parseInt(process.env.RESOLVER_CONCURRENCY ?? "4", 10);
const routeMaxAttempts = Number.parseInt(process.env.ROUTE_MAX_ATTEMPTS ?? "4", 10);
const routeTimeoutMs = Number.parseInt(process.env.ROUTE_TIMEOUT_MS ?? "30000", 10);
const workerRegion = RegionIdSchema.parse(process.env.WORKER_REGION ?? "global");
const candidateCipher = createCandidateCipherFromEnvironment();
// Resolution-only results are a deliberate development-only escape hatch. Fail closed when
// NODE_ENV is missing or has an unexpected value so a mis-bound production container cannot mark
// a task succeeded without encrypted Delivery candidates.
const allowResolutionOnly = process.env.NODE_ENV === "development";
const providerHealth = loadProviderHealthConfiguration();
const rolloutConfiguration = loadRolloutConfiguration();
const admissionConfiguration = loadAdmissionControlConfiguration();
const production = process.env.NODE_ENV === "production";
const ssstwitterDiagnosticTrace = createSSSTwitterDiagnosticTraceFromEnvironment({
  production,
  region: workerRegion,
  sink: (event) => process.stdout.write(`${JSON.stringify(event)}\n`)
});
const deploymentId = process.env.TIKDD_DEPLOYMENT_ID ?? (production ? "" : "tikdd");
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(deploymentId)) throw new Error("TIKDD_DEPLOYMENT_ID is invalid.");
const routePolicyMaximumStaleMs = Number.parseInt(process.env.ADMIN_ROUTE_POLICY_TTL_MS ?? "60000",10);
const localStackReadinessToken = process.env.LOCAL_STACK_READINESS_TOKEN ?? null;
const resolveQueueName = loadResolveQueueName(process.env.TIKDD_RESOLVE_QUEUE_NAME);
assertInternalStartup("worker");
const internalWindowEndsAt = getInternalRuntimeWindowEnd();

if (
  localStackReadinessToken !== null &&
  !/^[a-f0-9]{32}$/.test(localStackReadinessToken)
) {
  throw new Error("LOCAL_STACK_READINESS_TOKEN must be a 32-character lowercase hex value.");
}

if (process.env.NODE_ENV === "production" && enableMockProvider) {
  throw new Error("ENABLE_MOCK_PROVIDER must be false in production.");
}
if (enableTwitterSaverProvider && !twitterSaverTermsApproved) {
  throw new Error(
    "TWITTERSAVER_TERMS_APPROVED must be true before enabling the TwitterSaver adapter."
  );
}
if (enableDLPandaProvider && !dlPandaTermsApproved) {
  throw new Error("DLPANDA_TERMS_APPROVED must be true before enabling the DLPanda adapter.");
}

const catalogPlatforms = listPlatformDefinitions().map(({ id }) => id);
const pool = createDatabasePool();
const tasks = new TaskRepository(pool);
const redis = new Redis(redisUrl, { maxRetriesPerRequest: null });
const admissionStore =
  admissionConfiguration.enabled && admissionConfiguration.policy
    ? new RedisAdmissionStore(redis, admissionConfiguration.policy)
    : null;
const circuitStore = new RedisCircuitStore(redis);
const rolloutRules = new RolloutRuleRepository(pool);
const routePolicies = new AdminRoutePolicyRepository(pool, deploymentId);
const pilotControls = new PilotControlRepository(pool);
const rolloutRuntime = await createRolloutRuntime({
  redis,
  repository: rolloutRules,
  pilotRepository: pilotControls,
  configuration: rolloutConfiguration,
  production,
  onResult: (message) => process.stdout.write(`${message}\n`),
  onError: (error) =>
    process.stderr.write(
      `Provider rollout refresh failed: ${error instanceof Error ? error.message : "unknown error"}\n`
    )
});
const routePolicySource = new RuntimeRoutePolicySource(
  new RedisRoutePolicyStore(redis),
  () => routePolicies.loadRuntimeSnapshot(deploymentId, workerRegion),
  routePolicyMaximumStaleMs
);
const providers: ResolverProvider[] = [];
if (enableTwitterSaverProvider) {
  providers.push(new TwitterSaverProvider({ enabled: true }));
}
if (enableDLPandaProvider) {
  providers.push(new DLPandaProvider({ enabled: true }));
}
if (ssstwitterActivation.enabled) {
  providers.push(new SSSTwitterProvider({
    enabled: true,
    diagnosticTrace: ssstwitterDiagnosticTrace,
    region: workerRegion
  }));
}
if (savefrominsActivation.enabled) {
  providers.push(new SaveFromInsProvider({
    enabled: true,
    requestAuth: savefrominsActivation.requestAuth,
    diagnosticSink: (event) => process.stdout.write(`${JSON.stringify(event)}\n`)
  }));
}
if (snaptikActivation.enabled) {
  providers.push(new SnapTikMonsterProvider({ enabled: true }));
}
if (tikvidActivation.enabled) {
  providers.push(new TikVidProvider({ enabled: true }));
}
if (tikcdActivation.enabled) {
  providers.push(new TikCDProvider({ enabled: true }));
}
if (snapinstaActivation.enabled) {
  providers.push(new SnapInstaProvider({ enabled: true }));
}
if (fdownIsuruActivation.enabled) {
  providers.push(new FDownIsuruProvider({
    enabled: true,
    diagnosticSink: (event: FDownIsuruDiagnosticEvent) => process.stdout.write(`${JSON.stringify(event)}\n`)
  }));
}
if (socialDownloaderActivation.enabled) {
  providers.push(new SocialDownloaderProvider({
    enabled: true,
    approvedPlatforms: socialDownloaderActivation.approvedPlatforms,
    deliveryVerifiedPlatforms: socialDownloaderActivation.deliveryVerifiedPlatforms,
    requestBudgetOptions: {
      maxConcurrency: socialDownloaderActivation.maxConcurrency,
      minIntervalMs: socialDownloaderActivation.minIntervalMs,
      maxCooldownMs: socialDownloaderActivation.maxCooldownMs
    },
    diagnosticSink: (event) => process.stdout.write(`${JSON.stringify(event)}\n`)
  }));
}
if (pinterestVideoDownloaderActivation.enabled) {
  providers.push(new PinterestVideoDownloaderProvider({ enabled: true }));
}
if (vidDownActivation.enabled) {
  providers.push(new VidDownProvider({
    enabled: true,
    diagnosticSink: (event) => process.stdout.write(`${JSON.stringify(event)}\n`)
  }));
}
if (locoLoaderActivation.enabled) {
  providers.push(new LocoLoaderProvider({
    enabled: true,
    approvedPlatforms: locoLoaderActivation.approvedPlatforms,
    deliveryVerifiedPlatforms: locoLoaderActivation.deliveryVerifiedPlatforms,
    requestBudget: new RedisLocoLoaderRequestBudget(redis, {
      region: workerRegion,
      maxExtractions: locoLoaderActivation.maxExtractions,
      windowMs: locoLoaderActivation.quotaWindowMs,
      maxConcurrency: locoLoaderActivation.maxConcurrency,
      minIntervalMs: locoLoaderActivation.minIntervalMs
    })
  }));
}
if (nineXBuddyActivation.enabled) {
  providers.push(new NineXBuddyProvider({
    enabled: true,
    approvedPlatforms: nineXBuddyActivation.approvedPlatforms,
    deliveryVerifiedPlatforms: nineXBuddyActivation.deliveryVerifiedPlatforms,
    maxConcurrency: nineXBuddyActivation.maxConcurrency,
    minIntervalMs: nineXBuddyActivation.minIntervalMs,
    diagnosticSink: (event) => process.stdout.write(`${JSON.stringify(event)}\n`)
  }));
}
if (getXHamsterActivation.enabled) {
  providers.push(new GetXHamsterProvider({
    enabled: true,
    approvedPlatforms: getXHamsterActivation.approvedPlatforms,
    deliveryVerifiedPlatforms: getXHamsterActivation.deliveryVerifiedPlatforms,
    maxConcurrency: getXHamsterActivation.maxConcurrency,
    minIntervalMs: getXHamsterActivation.minIntervalMs
  }));
}
if (snapYTActivation.enabled) {
  providers.push(new SnapYTProvider({
    enabled: true,
    deliveryVerified: snapYTActivation.deliveryAuditApproved,
    maxConcurrency: snapYTActivation.maxConcurrency,
    minIntervalMs: snapYTActivation.minIntervalMs,
    diagnosticSink: (event) => process.stdout.write(`${JSON.stringify(event)}\n`)
  }));
}
if (noAdsDLActivation.enabled) {
  providers.push(new NoAdsDLProvider({
    enabled: true,
    deliveryVerified: noAdsDLActivation.deliveryAuditApproved,
    maxConcurrency: noAdsDLActivation.maxConcurrency,
    minIntervalMs: noAdsDLActivation.minIntervalMs,
    pollIntervalMs: noAdsDLActivation.pollIntervalMs,
    pollBudgetMs: noAdsDLActivation.pollBudgetMs,
    maxPreparedFormats: noAdsDLActivation.maxPreparedFormats,
    diagnosticSink: (event) => process.stdout.write(`${JSON.stringify(event)}\n`)
  }));
}
if (cobaltActivation.enabled) {
  const cobaltApiKey = process.env.COBALT_API_KEY?.trim();
  if (!cobaltApiKey) {
    throw new Error("COBALT_API_KEY must be configured before enabling Cobalt.");
  }
  providers.push(new CobaltProvider({
    enabled: true,
    apiUrl: cobaltActivation.apiUrl,
    apiKey: cobaltApiKey,
    approvedPlatforms: cobaltActivation.approvedPlatforms,
    deliveryVerifiedPlatforms: cobaltActivation.deliveryVerifiedPlatforms,
    deliveryVerifiedCapabilities: cobaltActivation.deliveryVerifiedCapabilities,
    diagnosticSink: (event) => process.stdout.write(`${JSON.stringify(event)}\n`),
    thumbnailDiagnosticSink: (event) => process.stdout.write(`${JSON.stringify(event)}\n`)
  }));
}
if (ytdlpActivation.enabled) {
  const hmacSecret = process.env.YTDLP_RUNNER_HMAC_SECRET?.trim();
  if (!hmacSecret || hmacSecret.length < 32) throw new Error("YTDLP_RUNNER_HMAC_SECRET must be configured before enabling yt-dlp.");
  providers.push(new YtDlpIsolatedProvider({ enabled: true, apiUrl: ytdlpActivation.apiUrl, hmacSecret,
    approvedPlatforms: ytdlpActivation.approvedPlatforms,
    deliveryVerifiedCapabilities: ytdlpActivation.deliveryVerifiedCapabilities }));
}
if (enableMockProvider) {
  providers.push(new MockProvider(catalogPlatforms));
}
const routingOptions: ProviderRouterOptions = {
  region: workerRegion,
  maxAttempts: routeMaxAttempts,
  rolloutSource: rolloutRuntime.source,
  preferenceSource: routePolicySource,
  ...(admissionStore
    ? {
        concurrencySource: {
          acquire: (key, maximumLimitOverride) => admissionStore.acquireProvider(key, maximumLimitOverride)
        }
      }
    : {}),
  production,
  ...(providerHealth.enabled && providerHealth.policy
    ? { healthSource: new RedisProviderRoutingHealthSource(circuitStore, providerHealth.policy) }
    : {})
};
const router = new ProviderRouter(providers, routingOptions);
const probeTimer = production && !internalWindowEndsAt && providerHealth.enabled && process.env.DOWNLOAD_PROBE_SAMPLES
  ? startDownloadProbes({samples:parseProbeSamples(process.env.DOWNLOAD_PROBE_SAMPLES), providers,
      routing:routingOptions, store:circuitStore, tasks, redis, deployment:deploymentId,
      youtubeBackup:process.env.DOWNLOAD_PROBE_YOUTUBE_BACKUP==="true",
      busy:async()=>await redis.llen("bull:"+resolveQueueName+":wait")>0 ||
        await redis.llen("bull:"+resolveQueueName+":active")>0})
  : null;
let healthRefreshLoop: HealthRefreshLoop | null = null;
if (providerHealth.enabled && providerHealth.policy) {
  healthRefreshLoop = startHealthRefreshLoop({
    tasks,
    store: circuitStore,
    policy: providerHealth.policy,
    refreshIntervalMs: providerHealth.refreshIntervalMs,
    onResult: (message) => process.stdout.write(`${message}\n`),
    onError: (error) =>
      process.stderr.write(
        `Provider health refresh failed: ${error instanceof Error ? error.message : "unknown error"}\n`
      )
  });
}

const worker = new Worker<ResolveJobData>(
  resolveQueueName,
  async (job) => {
    const data = ResolveJobDataSchema.parse(job.data);
    return processResolveJob(data, {
      onFallback:()=>{
        if (redis.status==="ready") void redis.set("tikdd:task-fallback:"+data.taskId,"1","EX",120).catch(()=>undefined);
      },
      tasks,
      router,
      routeTimeoutMs,
      candidateCipher,
      allowResolutionOnly,
      releaseAdmission: async (jobData) => {
        if (jobData.admissionPermitId && jobData.admissionReferenceId) {
          await admissionStore?.releaseTask(
            jobData.admissionPermitId,
            jobData.admissionReferenceId
          );
        }
      },
      logInternal: (event) => process.stderr.write(`${JSON.stringify(event)}\n`)
    });
  },
  {
    connection: redis,
    concurrency,
    lockDuration: 30_000
  }
);

const readinessWorker = localStackReadinessToken
  ? new Worker<{ nonce: string }>(
      `tikdd-local-readiness-${localStackReadinessToken}`,
      async (job) => {
        if (job.name !== "probe" || job.data.nonce !== localStackReadinessToken) {
          throw new Error("The local stack readiness probe is invalid.");
        }
        return { nonce: localStackReadinessToken };
      },
      { connection: redis, concurrency: 1 }
    )
  : null;

readinessWorker?.once("completed", () => {
  void readinessWorker.close().catch(() => {
    process.stderr.write("Local Worker readiness queue shutdown failed.\n");
  });
});

worker.on("completed", (job) => {
  process.stdout.write(`Resolved ${job.id ?? "unknown job"}\n`);
});

worker.on("failed", (job) => {
  process.stderr.write(`Resolver job ${job?.id ?? "unknown"} failed.\n`);
  void handleExhaustedResolveJob(
    job,
    tasks,
    async (jobData) => {
      if (jobData.admissionPermitId && jobData.admissionReferenceId) {
        await admissionStore?.releaseTask(
          jobData.admissionPermitId,
          jobData.admissionReferenceId
        );
      }
    },
    (event) => process.stderr.write(`${JSON.stringify(event)}\n`)
  ).catch(() => process.stderr.write("Terminal task failure handling failed.\n"));
});

worker.on("error", (error) => {
  process.stderr.write(`Worker error: ${error.message}\n`);
});

let publishingManifests = false;
async function publishManifests() {
  if (publishingManifests || redis.status !== "ready") return;
  publishingManifests = true;
  try {
    const snapshot = WorkerManifestsSchema.parse({
      deployment: deploymentId, region: workerRegion, observedAt: Date.now(),
      manifests: providers.filter(item=>item.manifest.enabled).map(item=>item.manifest)
    });
    await redis.set(workerManifestKey(deploymentId,workerRegion),JSON.stringify(snapshot),"PX",WORKER_MANIFEST_TTL_MS);
    const platforms = await Promise.all(catalogPlatforms.map(async platform => ({
      platform, status: await router.availability(platform).catch(() => "unknown")
    })));
    await redis.set(availabilityKey(deploymentId,workerRegion),JSON.stringify({platforms}),"PX",WORKER_MANIFEST_TTL_MS);
  } catch {
    process.stderr.write("Worker capability publication failed.\n");
  } finally {
    publishingManifests = false;
  }
}
const manifestTimer = production && !internalWindowEndsAt
  ? setInterval(() => void publishManifests(), WORKER_MANIFEST_TTL_MS / 3).unref() : null;
if (manifestTimer) void publishManifests();

const close = async (signal: string) => {
  if (manifestTimer) clearInterval(manifestTimer);
  if (probeTimer) clearInterval(probeTimer);
  process.stdout.write(`Worker received ${signal}; shutting down.\n`);
  healthRefreshLoop?.stop();
  rolloutRuntime.stop();
  await readinessWorker?.close();
  await worker.close();
  redis.disconnect();
  await pool.end();
  process.exit(0);
};

process.once("SIGINT", () => void close("SIGINT"));
process.once("SIGTERM", () => void close("SIGTERM"));

if (internalWindowEndsAt) {
  setTimeout(() => void close("INTERNAL_WINDOW_EXPIRED"), Math.max(0, internalWindowEndsAt.getTime() - Date.now())).unref();
}
