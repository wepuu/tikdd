import { PlatformIdSchema, ProviderCapabilityVerificationStatusSchema, ProviderDeliveryModeSchema, ProviderKindSchema, RegionIdSchema } from "@tikdd/contracts";
import { z } from "zod";
import {
  AdminDeploymentIdSchema,
  AdminOperationalStateSchema,
  AdminProviderIdSchema,
  AdminRevisionSchema,
  AdminSchemaVersionSchema,
  AdminTimestampSchema,
  RouteTupleSchema
} from "./common";

const BoundedCountSchema = z.number().int().nonnegative().max(1_000_000_000);
const RateBpsSchema = z.number().int().min(0).max(10_000);
const DurationSchema = z.number().int().nonnegative().max(120_000);
const BetaPlatformSchema = PlatformIdSchema;
const BetaCodeSchema = z.string().min(1).max(80).regex(/^[a-z0-9][a-z0-9_.-]*$/);
const BetaCountsSchema = z.record(BetaCodeSchema, BoundedCountSchema).superRefine((value, context) => {
  if (Object.keys(value).length > 16) {
    context.addIssue({ code: "custom", message: "Too many aggregate categories." });
  }
});

const AdminBetaTaskSummarySchema = z.strictObject({
  total: BoundedCountSchema,
  succeeded: BoundedCountSchema,
  failed: BoundedCountSchema,
  expired: BoundedCountSchema,
  active: BoundedCountSchema,
  successRateBps: RateBpsSchema.nullable().default(null),
  failureCounts: BetaCountsSchema
});

const AdminBetaAttemptSummarySchema = z.strictObject({
  total: BoundedCountSchema,
  succeeded: BoundedCountSchema,
  failed: BoundedCountSchema,
  successRateBps: RateBpsSchema.nullable(),
  failureCounts: BetaCountsSchema
});

const AdminBetaDeliverySummarySchema = z.strictObject({
  total: BoundedCountSchema,
  succeeded: BoundedCountSchema,
  failed: BoundedCountSchema,
  successRateBps: RateBpsSchema.nullable(),
  ticketCount: BoundedCountSchema.default(0),
  handoffCount: BoundedCountSchema.default(0),
  resultCounts: BetaCountsSchema
});

const AdminBetaBucketSchema = z.strictObject({
  latestEventAt: AdminTimestampSchema.nullable(),
  tasks: AdminBetaTaskSummarySchema,
  attempts: AdminBetaAttemptSummarySchema,
  deliveries: AdminBetaDeliverySummarySchema
});

export const AdminDegradedSourceSchema = z.enum([
  "postgres",
  "redis",
  "queue",
  "routing_health",
  "rollout",
  "pilot_guard",
  "operations",
  "editorial"
]);

export const AdminDependencyStateSchema = z.strictObject({
  id: z.enum(["postgres", "redis", "queue", "scheduler", "evidence", "content_snapshot"]),
  state: z.enum(["healthy", "stale", "unavailable"]),
  observedAt: AdminTimestampSchema.nullable()
});

export const AdminOverviewSchema = z.strictObject({
  schemaVersion: AdminSchemaVersionSchema,
  deployment: AdminDeploymentIdSchema,
  region: RegionIdSchema,
  generatedAt: AdminTimestampSchema,
  state: AdminOperationalStateSchema,
  queue: z.strictObject({
    queued: BoundedCountSchema,
    active: BoundedCountSchema,
    succeeded: BoundedCountSchema,
    failed: BoundedCountSchema
  }),
  delivery: z.strictObject({
    handoffCount: BoundedCountSchema,
    failureCount: BoundedCountSchema,
    successRateBps: RateBpsSchema.nullable()
  }),
  routes: z.strictObject({
    total: BoundedCountSchema,
    degraded: BoundedCountSchema,
    activeDenies: BoundedCountSchema
  }),
  publishing: z.strictObject({
    pendingDrafts: BoundedCountSchema,
    localeGaps: BoundedCountSchema,
    seoBlockers: BoundedCountSchema,
    activeSnapshotRevision: AdminRevisionSchema.nullable()
  }),
  dependencies: z.array(AdminDependencyStateSchema).max(12)
});

/** Sanitized, read-only Beta health aggregates. Never add task, URL, Provider, or media fields. */
export const AdminBetaHealthSchema = z.strictObject({
  schemaVersion: AdminSchemaVersionSchema,
  generatedAt: AdminTimestampSchema,
  window: z.strictObject({
    from: AdminTimestampSchema,
    to: AdminTimestampSchema,
    hours: z.number().int().min(1).max(168)
  }),
  platforms: z.array(BetaPlatformSchema).min(1).max(64),
  latestEventAt: AdminTimestampSchema.nullable(),
  totals: AdminBetaBucketSchema,
  byPlatform: z.record(BetaPlatformSchema, AdminBetaBucketSchema).superRefine((value, context) => {
    if (Object.keys(value).length > 64) context.addIssue({ code: "custom", message: "Too many platform aggregates." });
  })
});

export const AdminRouteSummarySchema = z.strictObject({
  schemaVersion: AdminSchemaVersionSchema,
  tuple: RouteTupleSchema,
  providerDisplayName: z.string().min(1).max(100),
  providerKind: ProviderKindSchema,
  manifestEnabled: z.boolean(),
  basePriority: z.number().int().min(0).max(1_000),
  deliveryModes: z.array(ProviderDeliveryModeSchema).max(3),
  verificationStatus: ProviderCapabilityVerificationStatusSchema,
  productionEligible: z.boolean(),
  preferencePosition: z.number().int().positive().max(64).nullable(),
  allocationBps: RateBpsSchema,
  trafficShareBps: RateBpsSchema,
  state: AdminOperationalStateSchema,
  rolloutRevision: AdminRevisionSchema.nullable(),
  policyRevision: AdminRevisionSchema.nullable(),
  circuitState: z.enum(["closed", "open", "half_open", "unknown"]),
  /** Number of successful half-open recovery probes observed by the circuit. */
  recoverySuccessCount: BoundedCountSchema.optional(),
  successRateBps: RateBpsSchema.nullable(),
  /** Optional for compatibility with older Admin snapshots. */
  accessFrictionRateBps: RateBpsSchema.nullable().optional(),
  p50LatencyMs: DurationSchema.nullable(),
  p95LatencyMs: DurationSchema.nullable(),
  activeConcurrency: BoundedCountSchema.nullable(),
  concurrencyLimit: BoundedCountSchema.nullable(),
  fallbackRateBps: RateBpsSchema.nullable(),
  sampleCount: BoundedCountSchema,
  observedAt: AdminTimestampSchema.nullable()
});

export const AdminRouteSeriesPointSchema = z.strictObject({
  bucketStartedAt: AdminTimestampSchema,
  successRateBps: RateBpsSchema.nullable(),
  p95LatencyMs: DurationSchema.nullable(),
  sampleCount: BoundedCountSchema
});

export const AdminRouteFailureSchema = z.strictObject({
  code: z.enum([
    "timeout",
    "rate_limited",
    "challenge",
    "schema",
    "availability",
    "invalid_result",
    "terminal_content",
    "other"
  ]),
  count: BoundedCountSchema
});

export const AdminRouteDetailSchema = z.strictObject({
  schemaVersion: AdminSchemaVersionSchema,
  summary: AdminRouteSummarySchema,
  windowStartedAt: AdminTimestampSchema,
  windowEndedAt: AdminTimestampSchema,
  series: z.array(AdminRouteSeriesPointSchema).max(288),
  failures: z.array(AdminRouteFailureSchema).max(8),
  canary: z.strictObject({
    state: z.enum(["fresh", "stale", "running", "failed", "unavailable", "not_configured"]),
    observedAt: AdminTimestampSchema.nullable()
  })
});

export const AdminProviderProjectionSchema = z.strictObject({
  schemaVersion: AdminSchemaVersionSchema,
  id: AdminProviderIdSchema,
  displayName: z.string().min(1).max(100),
  kind: ProviderKindSchema,
  enabled: z.boolean(),
  regions: z.array(z.union([RegionIdSchema, z.literal("*")])).min(1).max(32),
  timeoutMs: z.number().int().min(100).max(180_000),
  costWeight: z.number().min(0).max(1_000),
  capabilities: z
    .array(
      z.strictObject({
        platform: PlatformIdSchema,
        basePriority: z.number().int().min(0).max(1_000),
        deliveryModes: z.array(ProviderDeliveryModeSchema).max(3),
        verificationStatus: ProviderCapabilityVerificationStatusSchema,
        productionEligible: z.boolean()
      })
    )
    .min(1)
    .max(128)
});

export const AdminPlatformProjectionSchema = z.strictObject({
  schemaVersion: AdminSchemaVersionSchema,
  id: PlatformIdSchema,
  displayName: z.string().min(1).max(100),
  catalogStatus: z.enum(["stable", "experimental", "planned", "paused"]),
  catalogSource: z.enum(["curated", "yt-dlp"]),
  recognizedHosts: z
    .array(
      z.strictObject({
        hostname: z
          .string()
          .min(1)
          .max(253)
          .regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*\.[a-z]{2,}$/),
        allowSubdomains: z.boolean()
      })
    )
    .min(1)
    .max(64),
  providerCount: BoundedCountSchema,
  healthyRouteCount: BoundedCountSchema,
  publicAvailability: z.enum(["hidden", "preview", "listed", "paused"]),
  contentCoverageBps: RateBpsSchema,
  seoReady: z.boolean()
});

const downloadCount = z.number().int().nonnegative();
export const DownloadHealthRowSchema = z.strictObject({
  providerId: AdminProviderIdSchema, platform: PlatformIdSchema, region: RegionIdSchema,
  started: downloadCount, received: downloadCount, sent: downloadCount, failed: downloadCount,
  aborted: downloadCount, saved: downloadCount, unsaved: downloadCount, probes: downloadCount,
  probeFailures: downloadCount, lastProbe: AdminTimestampSchema.nullable()
});
export const AdminRouteListSchema = z.strictObject({
  reliability:z.array(z.object({
    platform:PlatformIdSchema,provider:z.string(),attempts:z.number().int(),successes:z.number().int(),
    fallback:z.number().int(),recovered:z.number().int(),timeouts:z.number().int(),p50:z.number().int(),p95:z.number().int()
  })).optional(),
  demand:z.array(z.object({platform:z.string(),reason:z.enum(["planned","paused","unavailable"]),today:z.number().int(),week:z.number().int(),month:z.number().int()})).optional(),
  downloadHealth: z.array(DownloadHealthRowSchema).max(2000).optional(),
  schemaVersion: AdminSchemaVersionSchema,
  generatedAt: AdminTimestampSchema,
  degradedSources: z.array(AdminDegradedSourceSchema).max(8),
  routes: z.array(AdminRouteSummarySchema).max(2_000)
});

export const AdminProviderListSchema = z.strictObject({
  schemaVersion: AdminSchemaVersionSchema,
  generatedAt: AdminTimestampSchema,
  providers: z.array(AdminProviderProjectionSchema).max(500)
});

export const AdminPlatformListSchema = z.strictObject({
  schemaVersion: AdminSchemaVersionSchema,
  generatedAt: AdminTimestampSchema,
  degradedSources: z.array(AdminDegradedSourceSchema).max(8),
  platforms: z.array(AdminPlatformProjectionSchema).max(500)
});

export const AdminRuntimeSchema = z.strictObject({
  schemaVersion: AdminSchemaVersionSchema,
  deployment: AdminDeploymentIdSchema,
  region: RegionIdSchema,
  authMode: z.literal("password"),
  writeMode: z.enum(["readonly", "content-draft", "full"]),
  generatedAt: AdminTimestampSchema,
  state: z.enum(["ready", "degraded", "unavailable"]),
  dependencies: z.array(AdminDependencyStateSchema).max(12),
  scheduler: z.strictObject({
    state: z.enum(["healthy", "stale", "unavailable"]),
    observedAt: AdminTimestampSchema.nullable()
  }),
  activeSnapshotRevision: AdminRevisionSchema.nullable()
});

export type AdminOverview = z.infer<typeof AdminOverviewSchema>;
export type AdminBetaHealth = z.infer<typeof AdminBetaHealthSchema>;
export type AdminRouteSummary = z.infer<typeof AdminRouteSummarySchema>;
export type AdminRouteDetail = z.infer<typeof AdminRouteDetailSchema>;
export type AdminProviderProjection = z.infer<typeof AdminProviderProjectionSchema>;
export type AdminPlatformProjection = z.infer<typeof AdminPlatformProjectionSchema>;
export type AdminRouteList = z.infer<typeof AdminRouteListSchema>;
export type AdminProviderList = z.infer<typeof AdminProviderListSchema>;
export type AdminPlatformList = z.infer<typeof AdminPlatformListSchema>;
export type AdminRuntime = z.infer<typeof AdminRuntimeSchema>;
