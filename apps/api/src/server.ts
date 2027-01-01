import { randomUUID } from "node:crypto";
import cors from "@fastify/cors";
import {
  RedisAdmissionStore,
  TrustedProxyResolver,
  loadAdmissionControlConfiguration
} from "@tikdd/admission-control";
import {
  availabilityKey, PlatformAvailabilitySchema, PlatformSchema, CreateResolveTaskRequestSchema,
  IdempotencyKeySchema,
  loadResolveQueueName,
  ResolveJobDataSchema,
  loadPublicWebOrigin,
  type ResolveJobData,
  type TaskError
} from "@tikdd/contracts";
import { assertInternalStartup, getInternalRuntimeWindowEnd } from "@tikdd/deployment-preflight";
import {
  createDatabasePool,
  OperationalDiagnosticsRepository,
  PilotControlRepository,
  PilotEvidenceRepository,
  RolloutRuleRepository,
  TaskAdmissionRepository,
  TaskIdempotencyConflictError,
  TaskRepository
} from "@tikdd/persistence";
import {
  detectPlatform,
  listPlatformSummaries,
  UnsupportedPlatformError
} from "@tikdd/platform";
import {
  DLPandaProvider,
  PinterestVideoDownloaderProvider,
  FDownIsuruProvider,
  SnapInstaProvider,
  SaveFromInsProvider,
  SnapTikMonsterProvider,
  SocialDownloaderProvider,
  SSSTwitterProvider,
  TikVidProvider,
  TikCDProvider,
  TwitterSaverProvider,
  VidDownProvider,
  LocoLoaderProvider,
  CobaltProvider,
  resolveJobAttemptsForPlatform
} from "@tikdd/providers";
import { RedisCircuitStore } from "@tikdd/routing-health";
import { Queue } from "bullmq";
import Fastify from "fastify";
import Redis from "ioredis";
import { registerProviderHealthDiagnostics } from "./provider-health-diagnostics";
import { registerPilotEvidenceDiagnostics } from "./pilot-evidence-diagnostics";
import { toPublicResolveTask } from "./public-task";
import { createTaskAdmissionHasherFromEnvironment } from "./task-admission";

const port = Number.parseInt(process.env.API_PORT ?? "4000", 10);
const taskTtlHours = Number.parseInt(process.env.TASK_TTL_HOURS ?? "24", 10);
const activeSourceTtlMs = Number.parseInt(process.env.ACTIVE_SOURCE_TTL_MS ?? "300000", 10);
const redisUrl = process.env.REDIS_URL ?? "redis://localhost:16379";
const webOrigin = loadPublicWebOrigin();
const providerDiagnosticsToken = process.env.PROVIDER_DIAGNOSTICS_TOKEN || null;
const pilotEvidenceDiagnosticsToken = process.env.PILOT_EVIDENCE_DIAGNOSTICS_TOKEN || null;
const pilotEvidenceDiagnosticsActorId = process.env.PILOT_EVIDENCE_DIAGNOSTICS_ACTOR_ID || null;
const workerRegion = process.env.WORKER_REGION ?? "global";
const admissionConfiguration = loadAdmissionControlConfiguration();
const observationClass = assertInternalStartup("api");
const internalWindowEndsAt = getInternalRuntimeWindowEnd();
const resolveQueueName = loadResolveQueueName(process.env.TIKDD_RESOLVE_QUEUE_NAME);

if (
  !Number.isFinite(port) ||
  !Number.isInteger(taskTtlHours) ||
  taskTtlHours < 1 ||
  taskTtlHours > 168 ||
  !Number.isInteger(activeSourceTtlMs) ||
  activeSourceTtlMs < 30_000 ||
  activeSourceTtlMs > 15 * 60_000
) {
  throw new Error("API_PORT, TASK_TTL_HOURS, and ACTIVE_SOURCE_TTL_MS are invalid.");
}

const app = Fastify({
  logger: {
    serializers: {
      req() {
        return { service: "api" };
      }
    }
  },
  trustProxy: false
});
const pool = createDatabasePool();
const tasks = new TaskRepository(pool);
const operationalDiagnostics = new OperationalDiagnosticsRepository(pool);
const pilotEvidence = new PilotEvidenceRepository(pool);
const pilotControl = new PilotControlRepository(pool);
const rolloutRules = new RolloutRuleRepository(pool);
const taskAdmission = new TaskAdmissionRepository(pool);
const taskAdmissionHasher = createTaskAdmissionHasherFromEnvironment();
const redis = new Redis(redisUrl, { maxRetriesPerRequest: null });
const admissionStore =
  admissionConfiguration.enabled && admissionConfiguration.policy
    ? new RedisAdmissionStore(redis, admissionConfiguration.policy)
    : null;
const trustedProxyResolver = new TrustedProxyResolver(admissionConfiguration.trustedProxyCidrs);
const circuitStore = new RedisCircuitStore(redis);
const resolveQueue = new Queue<ResolveJobData>(resolveQueueName, { connection: redis });

await app.register(cors, {
  origin: webOrigin,
  methods: ["GET", "POST"],
  exposedHeaders: ["X-TikDD-Resolve-Phase"],
  allowedHeaders: ["content-type", "idempotency-key"]
});

app.addHook("onSend", async (request, reply) => {
  if (request.method === "GET" && request.url === "/v1/platforms") {
    reply.header("Cache-Control", "public, max-age=300, stale-while-revalidate=600");
    return;
  }
  reply.header("Cache-Control", "no-store");
  reply.header("X-Robots-Tag", "noindex, nofollow, noarchive");
});

app.get("/health/live", async () => ({ status: "ok", service: "api" }));

app.get("/health/ready", async (_request, reply) => {
  try {
    await Promise.all([pool.query("SELECT 1"), redis.ping()]);
    return { status: "ready", service: "api" };
  } catch {
    return reply.code(503).send({ status: "not-ready", service: "api" });
  }
});

async function platformAvailability() {
  if (redis.status !== "ready") return {platforms:[]};
  try {
    const raw = await Promise.race([
      redis.get(availabilityKey(process.env.TIKDD_DEPLOYMENT_ID ?? "tikdd",workerRegion)),
      new Promise<null>(resolve=>setTimeout(()=>resolve(null),250))
    ]);
    if (raw) return PlatformAvailabilitySchema.parse(JSON.parse(raw));
  } catch { /* Stale or missing inventory cannot grant or deny a route. */ }
  return {platforms:[]};
}
app.get("/v1/platform-availability", platformAvailability);
app.post("/v1/platform-demand", {bodyLimit:128}, async (request,reply) => {
  if (request.headers.origin !== webOrigin) return reply.code(403).send();
  const value = request.body;
  if (!value || typeof value !== "object" || !("platform" in value) || Object.keys(value).length!==1)
    return reply.code(400).send();
  const platform = PlatformSchema.safeParse(value.platform);
  if (!platform.success) return reply.code(400).send();
  const status = (await platformAvailability()).platforms.find(x=>x.platform===platform.data)?.status;
  if (status && ["planned","paused","unavailable"].includes(status)) {
    const key = `tikdd:demand-limit:${workerRegion}:${platform.data}:${Math.floor(Date.now()/60000)}`;
    const result = await redis.multi().incr(key).expire(key,120).exec();
    if (Number(result?.[0]?.[1]) <= 60) {
      await pool.query(`INSERT INTO platform_demand_daily(day,platform,reason)
        VALUES ((now() AT TIME ZONE 'UTC')::date,$1,$2) ON CONFLICT(day,platform,reason)
        DO UPDATE SET request_count=platform_demand_daily.request_count+1`,[platform.data,status]);
    }
  }
  return reply.code(204).send();
});

app.get("/v1/platforms", async () => ({
  platforms: listPlatformSummaries()
}));

registerProviderHealthDiagnostics(app, {
  store: circuitStore,
  operations: operationalDiagnostics,
  rollout: rolloutRules,
  manifests: [
    new TwitterSaverProvider({ enabled: process.env.ENABLE_TWITTERSAVER_PROVIDER === "true" }).manifest,
    new SSSTwitterProvider({ enabled: process.env.ENABLE_SSSTWITTER_PROVIDER === "true" }).manifest,
    new DLPandaProvider({ enabled: process.env.ENABLE_DLPANDA_PROVIDER === "true" }).manifest,
    new SaveFromInsProvider({ enabled: process.env.ENABLE_SAVEFROMINS_PROVIDER === "true" }).manifest,
    new SnapTikMonsterProvider({ enabled: process.env.ENABLE_SNAPTIK_MONSTER_PROVIDER === "true" }).manifest,
    new TikVidProvider({ enabled: process.env.ENABLE_TIKVID_PROVIDER === "true" }).manifest,
    new TikCDProvider({ enabled: process.env.ENABLE_TIKCD_PROVIDER === "true" }).manifest,
    new SnapInstaProvider({ enabled: process.env.ENABLE_SNAPINSTA_PROVIDER === "true" }).manifest,
    new FDownIsuruProvider({ enabled: process.env.ENABLE_FDOWN_ISURU_PROVIDER === "true" }).manifest,
    new SocialDownloaderProvider({ enabled: process.env.ENABLE_SOCIALDOWNLOADER_PROVIDER === "true" }).manifest,
    new PinterestVideoDownloaderProvider({ enabled: process.env.ENABLE_PINTEREST_VIDEODOWNLOADER_PROVIDER === "true" }).manifest,
    new VidDownProvider({ enabled: process.env.ENABLE_VIDDOWN_PROVIDER === "true" }).manifest,
    new LocoLoaderProvider({ enabled: process.env.ENABLE_LOCOLOADER_PROVIDER === "true" }).manifest,
    new CobaltProvider({ enabled: process.env.ENABLE_COBALT_PROVIDER === "true" }).manifest
  ],
  region: workerRegion,
  token: providerDiagnosticsToken
});
registerPilotEvidenceDiagnostics(app, {
  store: pilotEvidence,
  pilot: pilotControl,
  token: pilotEvidenceDiagnosticsToken,
  actorId: pilotEvidenceDiagnosticsActorId
});

app.post("/v1/resolve-tasks", async (request, reply) => {
  if (internalWindowEndsAt && internalWindowEndsAt.getTime() <= Date.now()) {
    return reply.code(503).send({ error: { code: "CALIBRATION_WINDOW_CLOSED", message: "The authorized calibration window is closed.", retryable: false } });
  }
  const requestResult = CreateResolveTaskRequestSchema.safeParse(request.body);

  if (!requestResult.success) {
    return reply.code(400).send({
      error: {
        code: "INVALID_REQUEST",
        message: "Provide a valid supported URL.",
        retryable: false
      }
    });
  }

  const rawIdempotencyKey = request.headers["idempotency-key"];
  const idempotencyKeyResult =
    rawIdempotencyKey === undefined
      ? null
      : typeof rawIdempotencyKey === "string"
        ? IdempotencyKeySchema.safeParse(rawIdempotencyKey)
        : { success: false as const };
  if (idempotencyKeyResult && !idempotencyKeyResult.success) {
    return reply.code(400).send({
      error: {
        code: "INVALID_IDEMPOTENCY_KEY",
        message: "Provide a valid opaque Idempotency-Key header.",
        retryable: false
      }
    });
  }

  let detected: ReturnType<typeof detectPlatform>;
  try {
    detected = detectPlatform(requestResult.data.url);
  } catch (error) {
    const message =
      error instanceof UnsupportedPlatformError ? error.message : "The URL could not be recognized.";
    return reply.code(422).send({
      error: { code: "UNSUPPORTED_URL", message, retryable: false }
    });
  }

  const now = new Date();
  const availability = (await platformAvailability()).platforms.find(x=>x.platform===detected.platform)?.status;
  if (availability && ["planned","paused","unavailable"].includes(availability)) {
    const temporary = availability==="unavailable";
    return reply.code(temporary?503:422).send({error:{
      code:temporary?"PLATFORM_TEMPORARILY_UNAVAILABLE":"PLATFORM_NOT_OPEN",
      message:"Platform is currently unavailable.",retryable:temporary
    }});
  }
  const taskId = `tsk_${randomUUID().replaceAll("-", "")}`;
  const admissionPermitId =
    idempotencyKeyResult?.success === true
      ? `adp_${Buffer.from(taskAdmissionHasher.quotaPermit(idempotencyKeyResult.data)).toString("hex")}`
      : taskId;
  const admissionReferenceId = `adr_${randomUUID().replaceAll("-", "")}`;
  const taskExpiresAt = new Date(now.getTime() + taskTtlHours * 60 * 60 * 1000);
  const activeSourceExpiresAt = new Date(
    Math.min(taskExpiresAt.getTime(), now.getTime() + activeSourceTtlMs)
  );
  if (admissionStore && admissionConfiguration.policy) {
    let clientAddress: string;
    try {
      clientAddress = trustedProxyResolver.resolve({
        socketAddress: request.raw.socket.remoteAddress,
        forwardedFor: request.headers["x-forwarded-for"]
      });
    } catch {
      return reply.code(400).send({
        error: {
          code: "INVALID_REQUEST",
          message: "The request network path could not be validated.",
          retryable: false
        }
      });
    }
    try {
      const quota = await admissionStore.admitTask({
        clientIdentityDigest: taskAdmissionHasher.clientAddress(clientAddress),
        permitId: admissionPermitId,
        referenceId: admissionReferenceId,
        permitTtlMs: Math.min(
          admissionConfiguration.policy.taskPermitTtlMs,
          taskExpiresAt.getTime() - now.getTime()
        )
      });
      if (quota.kind !== "accepted") {
        reply.header("Retry-After", String(quota.retryAfterSeconds));
        return reply.code(429).send({
          error: {
            code: quota.kind === "rate-limited" ? "RATE_LIMITED" : "CONCURRENCY_LIMITED",
            message:
              quota.kind === "rate-limited"
                ? "The anonymous request allowance is exhausted."
                : "Too many resolution tasks are currently active.",
            retryable: true
          }
        });
      }
    } catch {
      await admissionStore
        .releaseTask(admissionPermitId, admissionReferenceId)
        .catch(() => undefined);
      request.log.error("anonymous task quota admission failed");
      return reply.code(503).send({
        error: {
          code: "ADMISSION_UNAVAILABLE",
          message: "Task admission is temporarily unavailable.",
          retryable: true
        }
      });
    }
  }
  let admission: Awaited<ReturnType<TaskAdmissionRepository["admit"]>>;
  try {
    admission = await taskAdmission.admit({
      task: {
        id: taskId,
        platform: detected.platform,
        canonicalUrl: detected.canonicalUrl,
        expiresAt: taskExpiresAt,
        observationClass
      },
      sourceFingerprint: taskAdmissionHasher.canonicalSource(
        detected.platform,
        detected.canonicalUrl
      ),
      requestFingerprint: taskAdmissionHasher.request({
        platform: detected.platform,
        canonicalUrl: detected.canonicalUrl
      }),
      idempotencyKeyDigest:
        idempotencyKeyResult?.success === true
          ? taskAdmissionHasher.idempotencyKey(idempotencyKeyResult.data)
          : null,
      activeSourceExpiresAt
    });
  } catch (error) {
    await admissionStore
      ?.releaseTask(admissionPermitId, admissionReferenceId)
      .catch(() => {
        request.log.error("task quota release failed");
      });
    if (error instanceof TaskIdempotencyConflictError) {
      return reply.code(409).send({
        error: {
          code: "IDEMPOTENCY_CONFLICT",
          message: "The idempotency key was already used for a different request.",
          retryable: false
        }
      });
    }
    request.log.error("task admission failed");
    return reply.code(503).send({
      error: {
        code: "ADMISSION_UNAVAILABLE",
        message: "Task admission is temporarily unavailable.",
        retryable: true
      }
    });
  }

  if (admission.kind === "duplicate") {
    await admissionStore
      ?.releaseTask(admissionPermitId, admissionReferenceId)
      .catch(() => {
        request.log.error("duplicate task quota release failed");
      });
    reply.header("Retry-After", String(admission.retryAfterSeconds));
    return reply.code(429).send({
      error: {
        code: "DUPLICATE_IN_PROGRESS",
        message: "This link is already being processed. Try again shortly.",
        retryable: true
      }
    });
  }
  if (admission.kind === "replayed") {
    await admissionStore
      ?.releaseTask(admissionPermitId, admissionReferenceId)
      .catch(() => {
        request.log.error("replayed task quota release failed");
      });
    return reply.code(202).send(toPublicResolveTask(admission.task));
  }
  const task = admission.task;

  const jobData = ResolveJobDataSchema.parse({
    ...(detected.platform==="youtube"?{deadlineAt:now.getTime()+120_000}:{}),
    taskId: task.id,
    admissionPermitId,
    admissionReferenceId,
    sourceUrl: requestResult.data.url,
    platform: detected.platform
  });

  try {
    await resolveQueue.add("resolve", jobData, {
      jobId: task.id,
      attempts: resolveJobAttemptsForPlatform(task.platform),
      backoff: { type: "exponential", delay: 1_000 },
      removeOnComplete: 500,
      removeOnFail: 1_000
    });
  } catch {
    const taskError: TaskError = {
      code: "QUEUE_UNAVAILABLE",
      message: "The resolver queue is temporarily unavailable.",
      retryable: true
    };
    try {
      await tasks.fail(task.id, taskError);
    } finally {
      await admissionStore
        ?.releaseTask(admissionPermitId, admissionReferenceId)
        .catch(() => {
          request.log.error("queued task quota release failed");
        });
    }
    request.log.error("resolve queue add failed");
    return reply.code(503).send({ error: taskError });
  }

  return reply.code(202).send(toPublicResolveTask(task));
});

app.get<{ Params: { taskId: string } }>("/v1/resolve-tasks/:taskId", async (request, reply) => {
  const task = await tasks.getById(request.params.taskId);
  if (!task) {
    return reply.code(404).send({
      error: {
        code: "TASK_NOT_FOUND",
        message: "The task does not exist or has expired.",
        retryable: false
      }
    });
  }
  if (task.platform==="youtube" && task.status==="resolving" && redis.status==="ready") {
    const fallback = await Promise.race([
      redis.get("tikdd:task-fallback:"+task.id).catch(()=>null),
      new Promise<null>(resolve=>setTimeout(()=>resolve(null),100))
    ]);
    if (fallback==="1") reply.header("X-TikDD-Resolve-Phase","fallback");
  }
  return toPublicResolveTask(task);
});

const close = async (signal: string) => {
  app.log.info({ signal }, "shutting down");
  await app.close();
  await resolveQueue.close();
  redis.disconnect();
  await pool.end();
  process.exit(0);
};

process.once("SIGINT", () => void close("SIGINT"));
process.once("SIGTERM", () => void close("SIGTERM"));

if (internalWindowEndsAt) {
  setTimeout(() => void close("INTERNAL_WINDOW_EXPIRED"), Math.max(0, internalWindowEndsAt.getTime() - Date.now())).unref();
}

await app.listen({ port, host: "0.0.0.0" });
