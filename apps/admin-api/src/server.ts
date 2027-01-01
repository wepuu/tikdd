import { AdminPasswordAuthService } from "./auth";
import { buildAdminApi } from "./app";
import { loadAdminApiConfiguration } from "./config";
import { AdminReadService } from "./read-service";
import { workerManifestKey } from "@tikdd/contracts";
import { workerInventory } from "./worker-manifests";
import {
  AdminControlPlaneReadRepository,
  AdminContentManagementRepository,
  AdminContentPublicationRepository,
  AdminAccountRepository,
  AdminPlatformPresentationRepository,
  AdminRoutePolicyRepository,
  AdminQualificationRepository,
  createDatabasePool,
  OperationalDiagnosticsRepository,
  OperationalServiceRepository,
  PilotControlRepository,
  PilotEvidenceRepository,
  RolloutRuleRepository
  ,BetaOperabilityRepository
} from "@tikdd/persistence";
import { listPlatformDefinitions } from "@tikdd/platform";
import {
  DLPandaProvider,
  LocoLoaderProvider, NineXBuddyProvider, CobaltProvider, YtDlpIsolatedProvider,
  PinterestVideoDownloaderProvider,
  FDownIsuruProvider,
  GetXHamsterProvider,
  SnapYTProvider,
  NoAdsDLProvider,
  SnapInstaProvider,
  SaveFromInsProvider,
  SnapTikMonsterProvider,
  SocialDownloaderProvider,
  parseSocialDownloaderPlatformConfiguration,
  TikCDProvider,
  SSSTwitterProvider,
  TikVidProvider,
  TwitterSaverProvider,
  VidDownProvider
} from "@tikdd/providers";
import { RedisCircuitStore } from "@tikdd/routing-health";
import { RedisRoutePolicyStore } from "@tikdd/route-policy";
import { RedisRolloutStore } from "@tikdd/rollout-control";
import { AdminCsrfProtector } from "./csrf";
import { AdminRoutePolicyService } from "./route-policy-service";
import { AdminBoundedProbeRunner } from "./probe-runner";
import { AdminPlatformManagementService } from "./platform-management-service";
import { AdminContentManagementService } from "./content-management-service";
import { WebContentRevalidator } from "./web-content-revalidator";
import { AdminQualificationService } from "./qualification-service";
import { loadAdmissionControlConfiguration,resolveProviderConcurrencyLimit } from "@tikdd/admission-control";
import { Queue } from "bullmq";
import Redis from "ioredis";

const configuration = loadAdminApiConfiguration();
const pool = createDatabasePool();
const redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:16379", {
  maxRetriesPerRequest: null
});
const queue = new Queue("resolve", { connection: redis });
const editorial = new AdminControlPlaneReadRepository(pool);
const operations = new OperationalDiagnosticsRepository(pool);
const operationalServices = new OperationalServiceRepository(pool);
const evidence = new PilotEvidenceRepository(pool);
const beta = new BetaOperabilityRepository(pool);
const rollout = new RolloutRuleRepository(pool);
const routePolicyWrites = new AdminRoutePolicyRepository(pool, configuration.deployment);
const guards = new PilotControlRepository(pool);
const circuits = new RedisCircuitStore(redis);
const routePolicyStore = new RedisRoutePolicyStore(redis);
const rolloutStore = new RedisRolloutStore(redis);
const providerAdapters = [
  new TwitterSaverProvider({ enabled: process.env.ENABLE_TWITTERSAVER_PROVIDER === "true" }),
  new SSSTwitterProvider({ enabled: process.env.ENABLE_SSSTWITTER_PROVIDER === "true" }),
  new DLPandaProvider({ enabled: process.env.ENABLE_DLPANDA_PROVIDER === "true" }),
  new SaveFromInsProvider({ enabled: process.env.ENABLE_SAVEFROMINS_PROVIDER === "true" }),
  new SnapTikMonsterProvider({ enabled: process.env.ENABLE_SNAPTIK_MONSTER_PROVIDER === "true" }),
  new TikCDProvider({ enabled: process.env.ENABLE_TIKCD_PROVIDER === "true" }),
  new TikVidProvider({ enabled: process.env.ENABLE_TIKVID_PROVIDER === "true" }),
  new SnapInstaProvider({ enabled: process.env.ENABLE_SNAPINSTA_PROVIDER === "true" }),
  new FDownIsuruProvider({ enabled: process.env.ENABLE_FDOWN_ISURU_PROVIDER === "true" }),
  new SocialDownloaderProvider({
    enabled: process.env.ENABLE_SOCIALDOWNLOADER_PROVIDER === "true",
    ...parseSocialDownloaderPlatformConfiguration({
      approvedPlatforms: process.env.SOCIALDOWNLOADER_APPROVED_PLATFORMS,
      deliveryVerifiedPlatforms: process.env.SOCIALDOWNLOADER_DELIVERY_VERIFIED_PLATFORMS
    })
  }),
  new PinterestVideoDownloaderProvider({ enabled: process.env.ENABLE_PINTEREST_VIDEODOWNLOADER_PROVIDER === "true" }),
  new VidDownProvider({ enabled: process.env.ENABLE_VIDDOWN_PROVIDER === "true" }),
  new GetXHamsterProvider({ enabled: process.env.ENABLE_GETXHAMSTER_PROVIDER === "true" }),
  new SnapYTProvider({
    enabled: process.env.ENABLE_SNAPYT_PROVIDER === "true",
    deliveryVerified: process.env.SNAPYT_DELIVERY_AUDIT_APPROVED === "true"
  }),
  new NoAdsDLProvider({
    enabled: process.env.ENABLE_NOADSDL_PROVIDER === "true",
    deliveryVerified: process.env.NOADSDL_DELIVERY_AUDIT_APPROVED === "true"
  })
];
const manifests = providerAdapters.map(({manifest})=>manifest);
const catalog = [...manifests,new LocoLoaderProvider().manifest,new NineXBuddyProvider().manifest,
  new CobaltProvider().manifest,new YtDlpIsolatedProvider().manifest];
const {deployment,region} = configuration;
const unavailable = workerInventory(null,deployment,region,catalog,Date.now());
let inventory = unavailable;
let refreshing = false;
async function refreshInventory() {
  if (refreshing || redis.status !== "ready") return;
  refreshing = true;
  try {
    const raw = await redis.get(workerManifestKey(deployment,region));
    inventory = workerInventory(raw,deployment,region,catalog,Date.now());
  } catch {
    inventory = unavailable;
  } finally {
    refreshing = false;
  }
}
const observeWorker = process.env.NODE_ENV === "production";
const inventoryTimer = observeWorker ? setInterval(() => void refreshInventory(), 10_000).unref() : null;
if (observeWorker) {
  redis.on("ready",refreshInventory);
  void refreshInventory();
}
const admission = loadAdmissionControlConfiguration();

const reads = new AdminReadService({
  deployment: configuration.deployment,
  region: configuration.region,
  authMode: "password",
  writeMode: configuration.writeMode,
  get manifests() {
    if (!observeWorker) return manifests;
    return (inventory.expiresAt > Date.now() ? inventory : unavailable).manifests;
  },
  reliability:async()=> (await pool.query(`SELECT platform,provider_id provider,count(*)::int attempts,
    count(*) FILTER(WHERE status='succeeded')::int successes,
    count(*) FILTER(WHERE attempt_order>1)::int fallback,
    count(*) FILTER(WHERE attempt_order>1 AND status='succeeded')::int recovered,
    count(*) FILTER(WHERE failure_code='provider_timeout')::int timeouts,
    (percentile_cont(0.5) WITHIN GROUP(ORDER BY extract(epoch from finished_at-started_at))*1000)::int p50,
    (percentile_cont(0.95) WITHIN GROUP(ORDER BY extract(epoch from finished_at-started_at))*1000)::int p95
    FROM provider_resolution_observations WHERE observation_class='public' AND terminal_at>=now()-interval '24 hours'
    AND region=$1 GROUP BY platform,provider_id ORDER BY platform,provider_id`,[region])).rows,
  demand:async()=> (await pool.query(`WITH bounds AS (SELECT (now() AT TIME ZONE 'UTC')::date AS d)
    SELECT platform,reason,COALESCE(sum(request_count) FILTER(WHERE day=d),0)::int today,
    COALESCE(sum(request_count) FILTER(WHERE day>=d-6),0)::int AS week,sum(request_count)::int AS "month"
    FROM platform_demand_daily,bounds WHERE day BETWEEN d-29 AND d
    GROUP BY platform,reason ORDER BY "month" DESC,platform`)).rows,
  inventoryStale: () => observeWorker && inventory.expiresAt <= Date.now(),
  platforms: listPlatformDefinitions(),
  circuits,
  rollout,
  ...(configuration.guardRequired ? { guards } : {}),
  guardRequired: configuration.guardRequired,
  guardMaximumStaleMs: configuration.guardMaximumStaleMs,
  operations,
  operationalServices,
  editorial,
  queue: {
    async getJobCounts(...types: string[]) {
      return queue.getJobCounts(...(types as Parameters<typeof queue.getJobCounts>));
    }
  },
  health: {
    async postgres() {
      await pool.query("SELECT 1");
    },
    async redis() {
      await redis.ping();
    },
    async queue() {
      await queue.getJobCounts("waiting");
    },
    async schedulerObservedAt() {
      const run = await evidence.latestEvaluatorRun();
      return typeof run?.finishedAt === "string" ? run.finishedAt : null;
    }
  },
  beta,
  readTimeoutMs: configuration.readTimeoutMs,
  freshnessMs: configuration.freshnessMs
});

const routePolicies = new AdminRoutePolicyService({
  deployment: configuration.deployment,
  region: configuration.region,
  manifests,
  catalogPlatforms: listPlatformDefinitions().map(({id})=>id),
  maximumConcurrencyByProvider: {},
  maximumConcurrencyForRoute: admission.policy
    ? (providerId,platform,region)=>resolveProviderConcurrencyLimit(admission.policy!,{providerId,platform,region})
    : ()=>undefined,
  commandSecret: configuration.commandSecret,
  projectionTtlMs: configuration.routePolicyProjectionTtlMs,
  reads: editorial,
  writes: routePolicyWrites,
  routeStore: routePolicyStore,
  rolloutStore,
  rolloutRepository: rollout,
  probeRunner: new AdminBoundedProbeRunner({redis,providers:providerAdapters,operations,region:configuration.region,
    authorized:process.env.TIKDD_CANARY_AUTHORIZED==="true"})
});

const platformManagement = new AdminPlatformManagementService({
  region: configuration.region,
  commandSecret: configuration.commandSecret,
  platforms: listPlatformDefinitions(),
  manifests,
  reads,
  writes: new AdminPlatformPresentationRepository(pool)
});
const qualification = new AdminQualificationService({
  region: configuration.region,
  commandSecret: configuration.commandSecret,
  freshnessMs: configuration.freshnessMs,
  manifests,
  repository: new AdminQualificationRepository(pool)
});
const webContentRevalidator = new WebContentRevalidator({ origin: configuration.webContent.origin, secret: configuration.webContent.revalidationSecret, timeoutMs: configuration.webContent.timeoutMs });
const contentManagement = new AdminContentManagementService({
  commandSecret: configuration.commandSecret,
  deployment: configuration.deployment,
  platforms: listPlatformDefinitions(),
  writes: new AdminContentManagementRepository(pool),
  publication: new AdminContentPublicationRepository(pool),
  seoEligibility: async()=>{const routes=await reads.listRoutes();return listPlatformDefinitions().filter(platform=>platform.status==="stable"&&routes.routes.some(route=>route.tuple.platform===platform.id&&route.tuple.region===configuration.region&&route.manifestEnabled&&route.productionEligible&&route.allocationBps>0&&!["open","paused","unavailable","stale"].includes(route.state))).map(platform=>platform.id);},
  revalidator: (paths,snapshotId) => webContentRevalidator.revalidate(paths,snapshotId)
  ,runtime:()=>reads.getRuntime()
  ,settings:{edge:configuration.edge,secretPresence:{originProof:Boolean(configuration.auth.originProof),csrfSigning:configuration.csrfSecret.length>=32,commandSigning:configuration.commandSecret.length>=32,webRevalidation:Boolean(configuration.webContent.revalidationSecret&&configuration.webContent.revalidationSecret.length>=32)}}
});

const app = buildAdminApi({
  configuration,
  authService: new AdminPasswordAuthService(new AdminAccountRepository(pool),redis),
  reads,
  routePolicies,
  platformManagement,
  contentManagement,
  qualification,
  csrfProtector: new AdminCsrfProtector(configuration.csrfSecret),
  logger: true
});

const close = async (signal: string) => {
  if (inventoryTimer) clearInterval(inventoryTimer);
  app.log.info({ signal }, "shutting down");
  await app.close();
  await queue.close();
  redis.disconnect();
  await pool.end();
  process.exit(0);
};

process.once("SIGINT", () => void close("SIGINT"));
process.once("SIGTERM", () => void close("SIGTERM"));

await app.listen({ port: configuration.port, host: configuration.host });
