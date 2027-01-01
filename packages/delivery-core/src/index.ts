import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes
} from "node:crypto";
import { lookup as dnsLookup } from "node:dns/promises";
import { BlockList } from "node:net";
import {
  DeliveryClientProcessingPlanSchema,
  INSTAGRAM_ARTIFACT_BYTES,
  X_ARTIFACT_BYTES,
  ResolveResultSchema
} from "@tikdd/contracts";
import { z } from "zod";

const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;
const FORMAT_ID_PATTERN = /^[A-Za-z0-9._-]+$/;

export const DeliveryModeSchema = z.enum(["redirect", "proxy", "temporary-object"]);
export type DeliveryMode = z.infer<typeof DeliveryModeSchema>;

export const DeliveryCandidateIdSchema = z.string().regex(/^dvc_[a-f0-9]{32}$/);
export const DeliveryTicketRecordIdSchema = z.string().regex(/^dtk_[a-f0-9]{32}$/);
export const DeliveryTokenSchema = z.string().regex(/^dlt_[A-Za-z0-9_-]{43}$/);
export const HostPolicyIdSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(?:[._-][a-z0-9]+)*$/);
export const InternalProviderIdSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-z0-9]+(?:[._-][a-z0-9]+)*$/);
export const EnvelopeKeyIdSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[A-Za-z0-9]+(?:[._:/-][A-Za-z0-9]+)*$/);

export const HttpsTargetUrlSchema = z
  .string()
  .url()
  .max(8_192)
  .superRefine((value, context) => {
    let url: URL;
    try {
      url = new URL(value);
    } catch {
      return;
    }
    if (url.protocol !== "https:") {
      context.addIssue({ code: "custom", message: "Delivery targets must use HTTPS." });
    }
    if (url.username || url.password) {
      context.addIssue({ code: "custom", message: "Delivery targets cannot embed credentials." });
    }
  });

export const SecretHeadersSchema = z
  .record(
    z.string().min(1).max(100).regex(/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/),
    z.string().max(4_096)
  )
  .superRefine((headers, context) => {
    if (Object.keys(headers).length > 32) {
      context.addIssue({ code: "custom", message: "Too many secret headers." });
    }
    for (const name of Object.keys(headers)) {
      if (/^(?:connection|content-length|cookie|host|proxy-|sec-|transfer-encoding)/i.test(name)) {
        context.addIssue({
          code: "custom",
          message: `The header ${name} is not eligible for candidate storage.`
        });
      }
    }
  });

const DeliveryCandidateBaseSchema = z.object({
  formatId: z.string().min(1).max(160).regex(FORMAT_ID_PATTERN),
  mode: DeliveryModeSchema,
  hostPolicyId: HostPolicyIdSchema,
  expiresAt: z.string().datetime({ offset: true })
});

export const DeliveryCandidateInputSchema = z.union([
  DeliveryCandidateBaseSchema.extend({
    kind: z.literal("target").optional(),
    targetUrl: HttpsTargetUrlSchema,
    secretHeaders: SecretHeadersSchema
  }),
  DeliveryCandidateBaseSchema.extend({
    kind: z.literal("processing"),
    mode: z.literal("proxy"),
    processing: DeliveryClientProcessingPlanSchema
  }),
  DeliveryCandidateBaseSchema.extend({
    kind: z.literal("artifact"),
    mode: z.literal("temporary-object"),
    artifact: z.strictObject({
      id: z.string().regex(/^yta_[a-f0-9]{32}$/),
      sizeBytes: z.number().int().positive().max(300 * 1_024 * 1_024),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
      mimeType: z.literal("video/mp4"),
      filename: z.string().min(1).max(120).regex(/^[A-Za-z0-9._-]+\.mp4$/)
    })
  })
]);
export type DeliveryCandidateInput = z.infer<typeof DeliveryCandidateInputSchema>;

export const ProviderResolutionSchema = z
  .object({
    result: ResolveResultSchema,
    candidates: z.array(DeliveryCandidateInputSchema).max(100)
  })
  .superRefine((resolution, context) => {
    const formatIds = new Set(resolution.result.formats.map(({ id }) => id));
    const candidateIds = new Set<string>();
    resolution.candidates.forEach((candidate, index) => {
      if (!formatIds.has(candidate.formatId)) {
        context.addIssue({
          code: "custom",
          message: "A delivery candidate does not match a public format.",
          path: ["candidates", index, "formatId"]
        });
      }
      if (candidateIds.has(candidate.formatId)) {
        context.addIssue({
          code: "custom",
          message: "A public format has more than one delivery candidate.",
          path: ["candidates", index, "formatId"]
        });
      }
      candidateIds.add(candidate.formatId);
    });
  });
export type ProviderResolution = z.infer<typeof ProviderResolutionSchema>;

export const CompleteProviderResolutionSchema = ProviderResolutionSchema.superRefine(
  (resolution, context) => {
    const candidateIds = new Set(resolution.candidates.map(({ formatId }) => formatId));
    resolution.result.formats.forEach((format, index) => {
      if (!candidateIds.has(format.id)) {
        context.addIssue({
          code: "custom",
          message: "A production format is missing its delivery candidate.",
          path: ["result", "formats", index, "id"]
        });
      }
    });
  }
);

export const CandidateSecretSchema = z.union([
  z.object({
    kind: z.literal("target").optional(),
    targetUrl: HttpsTargetUrlSchema,
    secretHeaders: SecretHeadersSchema
  }),
  z.object({
    kind: z.literal("processing"),
    processing: DeliveryClientProcessingPlanSchema
  }),
  z.object({
    kind: z.literal("artifact"),
    artifact: z.strictObject({
      id: z.string().regex(/^yta_[a-f0-9]{32}$/),
      sizeBytes: z.number().int().positive().max(300 * 1_024 * 1_024),
      sha256: z.string().regex(/^[a-f0-9]{64}$/),
      mimeType: z.literal("video/mp4"),
      filename: z.string().min(1).max(120).regex(/^[A-Za-z0-9._-]+\.mp4$/)
    })
  })
]);
export type CandidateSecret = z.infer<typeof CandidateSecretSchema>;

const Base64UrlSchema = z.string().min(1).max(100_000).regex(BASE64URL_PATTERN);

export const EncryptedEnvelopeSchema = z
  .object({
    algorithm: z.literal("aes-256-gcm"),
    keyId: EnvelopeKeyIdSchema,
    iv: Base64UrlSchema,
    ciphertext: Base64UrlSchema,
    authTag: Base64UrlSchema
  })
  .superRefine((envelope, context) => {
    if (Buffer.from(envelope.iv, "base64url").byteLength !== 12) {
      context.addIssue({ code: "custom", message: "AES-GCM IV must be 12 bytes.", path: ["iv"] });
    }
    if (Buffer.from(envelope.authTag, "base64url").byteLength !== 16) {
      context.addIssue({
        code: "custom",
        message: "AES-GCM authentication tag must be 16 bytes.",
        path: ["authTag"]
      });
    }
    const ciphertextLength = Buffer.from(envelope.ciphertext, "base64url").byteLength;
    if (ciphertextLength < 1 || ciphertextLength > 65_536) {
      context.addIssue({
        code: "custom",
        message: "Encrypted candidate payload has an invalid size.",
        path: ["ciphertext"]
      });
    }
  });
export type EncryptedEnvelope = z.infer<typeof EncryptedEnvelopeSchema>;

export const EncryptedDeliveryCandidateSchema = z.object({
  id: DeliveryCandidateIdSchema,
  formatId: z.string().min(1).max(160).regex(FORMAT_ID_PATTERN),
  providerId: InternalProviderIdSchema,
  mode: DeliveryModeSchema,
  hostPolicyId: HostPolicyIdSchema,
  envelope: EncryptedEnvelopeSchema,
  expiresAt: z.string().datetime({ offset: true })
});
export type EncryptedDeliveryCandidate = z.infer<typeof EncryptedDeliveryCandidateSchema>;

export const DeliveryHostPolicySchema = z.object({
  id: HostPolicyIdSchema,
  providerId: InternalProviderIdSchema,
  modes: z.array(DeliveryModeSchema).min(1),
  hosts: z.array(z.string().min(1).max(253).regex(/^[a-z0-9.-]+$/)),
  hostSuffixes: z.array(z.string().min(1).max(253).regex(/^[a-z0-9.-]+$/)).default([]),
  exactPaths: z.array(z.string().min(1).max(256).regex(/^\/[A-Za-z0-9._~!$&'()*+,;=:@%\/-]*$/)).default([]),
  pathPrefixes: z.array(z.string().min(1).max(256).regex(/^\/[A-Za-z0-9._~!$&'()*+,;=:@%\/-]*$/)).default([]),
  requiredQueryParameters: z.record(
    z.string().min(1).max(80).regex(/^[A-Za-z0-9._~-]+$/),
    z.string().min(1).max(256)
  ).default({}),
  requiredQueryKeys: z.array(
    z.string().min(1).max(80).regex(/^[A-Za-z0-9._~-]+$/)
  ).default([]),
  allowedQueryKeys: z.array(
    z.string().min(1).max(80).regex(/^[A-Za-z0-9._~-]+$/)
  ).default([]),
  rejectQueryParameters: z.boolean().default(false),
  browserHandoff: z.enum(["navigate", "cors-download", "client-process", "server-download"]).default("navigate"),
  relay: z.object({
    maximumBytes: z.number().int().positive().max(512 * 1_024 * 1_024),
    maximumDurationMs: z.number().int().min(5_000).max(300_000),
    allowedMimeTypes: z.array(z.string().min(1).max(100)).min(1).max(10)
  }).optional(),
  artifact: z.object({
    rootId: z.literal("ytdlp-artifacts-v1"),
    maximumBytes: z.number().int().positive().max(512 * 1_024 * 1_024),
    allowedMimeTypes: z.array(z.string().min(1).max(100)).min(1).max(10)
  }).optional(),
  queryValuePatterns: z.record(
    z.string().min(1).max(80).regex(/^[A-Za-z0-9._~-]+$/),
    z.string().min(1).max(200)
  ).default({}),
  expiryQueryKey: z.string().min(1).max(80).regex(/^[A-Za-z0-9._~-]+$/).optional(),
  maximumFutureExpiryMs: z.number().int().positive().max(86_400_000).optional()
}).superRefine((policy, context) => {
  if (policy.hosts.length === 0 && policy.hostSuffixes.length === 0 && !policy.artifact) {
    context.addIssue({ code: "custom", message: "A delivery host policy must include an exact host or reviewed suffix." });
  }
  if (policy.browserHandoff === "server-download" &&
      !((policy.modes.includes("proxy") && policy.relay) || (policy.modes.includes("temporary-object") && policy.artifact))) {
    context.addIssue({ code: "custom", message: "Server download policies require bounded relay or artifact limits." });
  }
  if (policy.relay && policy.browserHandoff !== "server-download") {
    context.addIssue({ code: "custom", message: "Relay limits are only valid for server download policies." });
  }
  if (policy.artifact && (!policy.modes.includes("temporary-object") || policy.browserHandoff !== "server-download")) {
    context.addIssue({ code: "custom", message: "Artifact limits require temporary-object server download." });
  }
});
export type DeliveryHostPolicy = z.infer<typeof DeliveryHostPolicySchema>;

export const TWITTERSAVER_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "twittersaver-media-v1",
  providerId: "twittersaver",
  modes: ["redirect"],
  hosts: ["dl.snapcdn.app"]
});

export const SSSTWITTER_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "ssstwitter-media-v1",
  providerId: "ssstwitter",
  modes: ["redirect"],
  hosts: ["ssscdn.io"]
});

export const SAVEFROMINS_INSTAGRAM_MEDIA_HOST_POLICY_V1 = DeliveryHostPolicySchema.parse({
  id: "savefromins-instagram-media-v1",
  providerId: "savefromins",
  modes: ["redirect"],
  hosts: [],
  hostSuffixes: ["cdninstagram.com"]
});

export const SAVEFROMINS_INSTAGRAM_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "savefromins-instagram-media-v2",
  providerId: "savefromins",
  modes: ["redirect"],
  hosts: [],
  hostSuffixes: ["cdninstagram.com", "fna.fbcdn.net"]
});

export const SNAPTIK_MONSTER_TIKTOK_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "snaptik-monster-tiktok-media-v1",
  providerId: "snaptik-monster",
  modes: ["redirect"],
  hosts: ["tikcdn.beubagah.com"]
});

export const TIKCD_TIKTOK_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "tikcd-tiktok-media-v1",
  providerId: "tikcd",
  modes: ["redirect"],
  hosts: [],
  hostSuffixes: ["tiktokcdn-us.com"],
  browserHandoff: "cors-download"
});

export const FDOWN_ISURU_FACEBOOK_MEDIA_HOST_POLICY_V1 = DeliveryHostPolicySchema.parse({
  id: "fdown-isuru-facebook-media-v1",
  providerId: "fdown-isuru",
  modes: ["redirect"],
  hosts: [],
  hostSuffixes: ["fna.fbcdn.net"]
});

export const FDOWN_ISURU_FACEBOOK_MEDIA_HOST_POLICY_V2 = DeliveryHostPolicySchema.parse({
  id: "fdown-isuru-facebook-media-v2",
  providerId: "fdown-isuru",
  modes: ["redirect"],
  hosts: [],
  hostSuffixes: ["fbcdn.net"],
  browserHandoff: "cors-download"
});

export const SOCIALDOWNLOADER_SPACE_FACEBOOK_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "socialdownloader-space-facebook-media-v1",
  providerId: "socialdownloader-space",
  modes: ["redirect"],
  hosts: ["www.socialdownloader.space"],
  pathPrefixes: ["/api/video"]
});

export const SOCIALDOWNLOADER_SPACE_X_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "socialdownloader-space-x-media-v1",
  providerId: "socialdownloader-space",
  modes: ["redirect"],
  hosts: ["www.socialdownloader.space"],
  pathPrefixes: ["/api/video"]
});

export const SOCIALDOWNLOADER_SPACE_TIKTOK_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "socialdownloader-space-tiktok-media-v1",
  providerId: "socialdownloader-space",
  modes: ["redirect"],
  hosts: ["www.socialdownloader.space"],
  pathPrefixes: ["/api/video"]
});

export const PINTEREST_VIDEODOWNLOADER_PINTEREST_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "pinterest-videodownloader-pinterest-media-v1",
  providerId: "pinterest-videodownloader",
  modes: ["redirect"],
  hosts: ["v1.pinimg.com"]
});

export const VIDDOWN_NET_VIMEO_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "viddown-net-vimeo-media-v1",
  providerId: "viddown-net",
  modes: ["redirect"],
  hosts: ["player.vimeo.com"]
});

export const VIDOMON_OKRU_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "vidomon-okru-media-v1",
  providerId: "vidomon",
  modes: ["redirect"],
  hosts: [],
  hostSuffixes: ["okcdn.ru"],
  browserHandoff: "navigate"
});

export const LOCOLOADER_XHAMSTER_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "locoloader-xhamster-media-v1",
  providerId: "locoloader",
  modes: ["redirect"],
  hosts: [],
  hostSuffixes: ["xhcdn.com"],
  browserHandoff: "navigate"
});

export const NINE_X_BUDDY_XHAMSTER_ARTIFACT_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "9xbuddy-xhamster-artifact-v1",
  providerId: "9xbuddy",
  modes: ["redirect"],
  hosts: ["ab.9xbud.com"],
  browserHandoff: "navigate"
});

export const GETXHAMSTER_XHAMSTER_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "getxhamster-xhamster-media-v1",
  providerId: "getxhamster",
  modes: ["redirect"],
  hosts: [],
  hostSuffixes: ["xhcdn.com", "ahcdn.com"],
  browserHandoff: "cors-download"
});

export const SNAPYT_YOUTUBE_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "snapyt-app-youtube-media-v1",
  providerId: "snapyt-app",
  modes: ["redirect"],
  hosts: ["www.snapyt.app"],
  exactPaths: ["/wp-admin/admin-ajax.php"],
  requiredQueryParameters: { action: "snapyt_force_download" },
  requiredQueryKeys: ["pid", "fmt", "nonce"],
  allowedQueryKeys: ["action", "pid", "fmt", "nonce"],
  browserHandoff: "navigate"
});

export const NOADSDL_YOUTUBE_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "noadsdl-youtube-media-v1",
  providerId: "noadsdl",
  modes: ["redirect"],
  hosts: ["noadsdl.com"],
  exactPaths: [],
  pathPrefixes: ["/api/free-download/file"],
  rejectQueryParameters: true,
  browserHandoff: "navigate"
});

// Cobalt is isolated behind the Worker and remains fail-closed until each platform has an
// independent redirect and cross-exit audit. These policies intentionally list only known source
// CDNs; the Cobalt adapter cannot activate a platform merely because the service advertises it.
export const COBALT_SELFHOSTED_OKRU_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "cobalt-selfhosted-okru-media-v1",
  providerId: "cobalt-selfhosted",
  modes: ["redirect"],
  hosts: [],
  hostSuffixes: ["okcdn.ru"],
  browserHandoff: "navigate"
});

export const COBALT_SELFHOSTED_X_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "cobalt-selfhosted-x-media-v1",
  providerId: "cobalt-selfhosted",
  modes: ["redirect"],
  hosts: ["video.twimg.com", "pbs.twimg.com"],
  browserHandoff: "navigate"
});

export const COBALT_SELFHOSTED_INSTAGRAM_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "cobalt-selfhosted-instagram-media-v1",
  providerId: "cobalt-selfhosted",
  modes: ["redirect"],
  hosts: [],
  hostSuffixes: ["cdninstagram.com", "fbcdn.net"],
  browserHandoff: "navigate"
});

export const COBALT_SELFHOSTED_TIKTOK_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "cobalt-selfhosted-tiktok-media-v1",
  providerId: "cobalt-selfhosted",
  modes: ["redirect"],
  hosts: [],
  hostSuffixes: ["tiktokcdn.com", "tiktokcdn-us.com", "ibytedtos.com", "muscdn.com"],
  browserHandoff: "navigate"
});

export const COBALT_SELFHOSTED_FACEBOOK_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "cobalt-selfhosted-facebook-media-v1",
  providerId: "cobalt-selfhosted",
  modes: ["redirect"],
  hosts: [],
  hostSuffixes: ["fbcdn.net"],
  browserHandoff: "navigate"
});

export const COBALT_SELFHOSTED_PINTEREST_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "cobalt-selfhosted-pinterest-media-v1",
  providerId: "cobalt-selfhosted",
  modes: ["redirect"],
  hosts: [],
  hostSuffixes: ["pinimg.com"],
  browserHandoff: "navigate"
});

export const COBALT_SELFHOSTED_VIMEO_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "cobalt-selfhosted-vimeo-media-v1",
  providerId: "cobalt-selfhosted",
  modes: ["redirect"],
  hosts: ["player.vimeo.com", "vod-progressive.akamaized.net"],
  browserHandoff: "navigate"
});

export const COBALT_SELFHOSTED_TUNNEL_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "cobalt-selfhosted-tunnel-media-v1",
  providerId: "cobalt-selfhosted",
  modes: ["proxy"],
  hosts: ["media.tikdd.cc"],
  exactPaths: ["/tunnel"],
  requiredQueryKeys: ["id", "exp", "sig", "sec", "iv"],
  allowedQueryKeys: ["id", "exp", "sig", "sec", "iv"],
  queryValuePatterns: {
    id: "^[A-Za-z0-9_-]{21}$",
    exp: "^[0-9]{13}$",
    sig: "^[A-Za-z0-9_-]{43}$",
    sec: "^[A-Za-z0-9_-]{43}$",
    iv: "^[A-Za-z0-9_-]{22}$"
  },
  expiryQueryKey: "exp",
  maximumFutureExpiryMs: 330_000,
  browserHandoff: "navigate"
});

export const COBALT_SELFHOSTED_PROCESSING_MEDIA_HOST_POLICY = DeliveryHostPolicySchema.parse({
  ...COBALT_SELFHOSTED_TUNNEL_MEDIA_HOST_POLICY,
  id: "cobalt-selfhosted-processing-media-v1",
  browserHandoff: "client-process"
});

export const YTDLP_DAILYMOTION_DIRECT_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "ytdlp-dailymotion-direct-v1",
  providerId: "ytdlp-isolated",
  modes: ["redirect"],
  hosts: ["vod-progressive.akamaized.net"],
  hostSuffixes: ["dmcdn.net"],
  browserHandoff: "navigate"
});

export const YTDLP_DAILYMOTION_RELAY_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "ytdlp-dailymotion-relay-v1",
  providerId: "ytdlp-isolated",
  modes: ["proxy"],
  hosts: ["vod-progressive.akamaized.net"],
  hostSuffixes: ["dmcdn.net"],
  browserHandoff: "server-download",
  relay: { maximumBytes: 300 * 1_024 * 1_024, maximumDurationMs: 180_000, allowedMimeTypes: ["video/mp4"] }
});

export const YTDLP_DAILYMOTION_ARTIFACT_POLICY = DeliveryHostPolicySchema.parse({
  id: "ytdlp-dailymotion-artifact-v1",
  providerId: "ytdlp-isolated",
  modes: ["temporary-object"],
  hosts: [],
  browserHandoff: "server-download",
  artifact: { rootId: "ytdlp-artifacts-v1", maximumBytes: 300 * 1_024 * 1_024, allowedMimeTypes: ["video/mp4"] }
});

export const YTDLP_YOUTUBE_ARTIFACT_POLICY = DeliveryHostPolicySchema.parse({
  id: "ytdlp-youtube-artifact-v1",
  providerId: "ytdlp-isolated",
  modes: ["temporary-object"],
  hosts: [],
  browserHandoff: "server-download",
  artifact: { rootId: "ytdlp-artifacts-v1", maximumBytes: 300 * 1_024 * 1_024, allowedMimeTypes: ["video/mp4"] }
});

export const YTDLP_X_ARTIFACT_POLICY = DeliveryHostPolicySchema.parse({
  id: "ytdlp-x-artifact-v1",
  providerId: "ytdlp-isolated",
  modes: ["temporary-object"],
  hosts: [],
  browserHandoff: "server-download",
  artifact: { rootId: "ytdlp-artifacts-v1", maximumBytes: X_ARTIFACT_BYTES, allowedMimeTypes: ["video/mp4"] }
});

export const YTDLP_INSTAGRAM_ARTIFACT_POLICY = DeliveryHostPolicySchema.parse({
  id: "ytdlp-instagram-artifact-v1",
  providerId: "ytdlp-isolated",
  modes: ["temporary-object"],
  hosts: [],
  browserHandoff: "server-download",
  artifact: { rootId: "ytdlp-artifacts-v1", maximumBytes: INSTAGRAM_ARTIFACT_BYTES, allowedMimeTypes: ["video/mp4"] }
});

export const YTDLP_OK_ARTIFACT_POLICY = DeliveryHostPolicySchema.parse({
  id: "ytdlp-odnoklassniki-artifact-v1", providerId: "ytdlp-isolated",
  modes: ["temporary-object"], hosts: [], browserHandoff: "server-download",
  artifact: { rootId: "ytdlp-artifacts-v1", maximumBytes: 48_000_000, allowedMimeTypes: ["video/mp4"] }
});

export const YTDLP_STREAMABLE_ARTIFACT_POLICY = DeliveryHostPolicySchema.parse({
  id: "ytdlp-streamable-artifact-v1",
  providerId: "ytdlp-isolated",
  modes: ["temporary-object"],
  hosts: [],
  browserHandoff: "server-download",
  artifact: { rootId: "ytdlp-artifacts-v1", maximumBytes: 300 * 1_024 * 1_024, allowedMimeTypes: ["video/mp4"] }
});

export const YTDLP_YOUTUBE_DIRECT_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "ytdlp-youtube-direct-v1",
  providerId: "ytdlp-isolated",
  modes: ["redirect"],
  hosts: [],
  hostSuffixes: ["googlevideo.com"],
  browserHandoff: "navigate"
});

export const YTDLP_YOUTUBE_RELAY_HOST_POLICY = DeliveryHostPolicySchema.parse({
  id: "ytdlp-youtube-relay-v1",
  providerId: "ytdlp-isolated",
  modes: ["proxy"],
  hosts: [],
  hostSuffixes: ["googlevideo.com"],
  browserHandoff: "server-download",
  relay: { maximumBytes: 300 * 1_024 * 1_024, maximumDurationMs: 180_000, allowedMimeTypes: ["video/mp4"] }
});

/** @deprecated Use the explicit versioned policy constants. */
export const FDOWN_ISURU_FACEBOOK_MEDIA_HOST_POLICY = FDOWN_ISURU_FACEBOOK_MEDIA_HOST_POLICY_V1;

const HOST_POLICIES = new Map<string, DeliveryHostPolicy>([
  [TWITTERSAVER_MEDIA_HOST_POLICY.id, TWITTERSAVER_MEDIA_HOST_POLICY],
  [SSSTWITTER_MEDIA_HOST_POLICY.id, SSSTWITTER_MEDIA_HOST_POLICY],
  [SAVEFROMINS_INSTAGRAM_MEDIA_HOST_POLICY_V1.id, SAVEFROMINS_INSTAGRAM_MEDIA_HOST_POLICY_V1],
  [SAVEFROMINS_INSTAGRAM_MEDIA_HOST_POLICY.id, SAVEFROMINS_INSTAGRAM_MEDIA_HOST_POLICY],
  [SNAPTIK_MONSTER_TIKTOK_MEDIA_HOST_POLICY.id, SNAPTIK_MONSTER_TIKTOK_MEDIA_HOST_POLICY],
  [TIKCD_TIKTOK_MEDIA_HOST_POLICY.id, TIKCD_TIKTOK_MEDIA_HOST_POLICY],
  [FDOWN_ISURU_FACEBOOK_MEDIA_HOST_POLICY_V1.id, FDOWN_ISURU_FACEBOOK_MEDIA_HOST_POLICY_V1],
  [FDOWN_ISURU_FACEBOOK_MEDIA_HOST_POLICY_V2.id, FDOWN_ISURU_FACEBOOK_MEDIA_HOST_POLICY_V2],
  [SOCIALDOWNLOADER_SPACE_FACEBOOK_MEDIA_HOST_POLICY.id, SOCIALDOWNLOADER_SPACE_FACEBOOK_MEDIA_HOST_POLICY],
  [SOCIALDOWNLOADER_SPACE_X_MEDIA_HOST_POLICY.id, SOCIALDOWNLOADER_SPACE_X_MEDIA_HOST_POLICY],
  [SOCIALDOWNLOADER_SPACE_TIKTOK_MEDIA_HOST_POLICY.id, SOCIALDOWNLOADER_SPACE_TIKTOK_MEDIA_HOST_POLICY],
  [PINTEREST_VIDEODOWNLOADER_PINTEREST_MEDIA_HOST_POLICY.id, PINTEREST_VIDEODOWNLOADER_PINTEREST_MEDIA_HOST_POLICY],
  [VIDDOWN_NET_VIMEO_MEDIA_HOST_POLICY.id, VIDDOWN_NET_VIMEO_MEDIA_HOST_POLICY],
  [VIDOMON_OKRU_MEDIA_HOST_POLICY.id, VIDOMON_OKRU_MEDIA_HOST_POLICY],
  [LOCOLOADER_XHAMSTER_MEDIA_HOST_POLICY.id, LOCOLOADER_XHAMSTER_MEDIA_HOST_POLICY],
  [NINE_X_BUDDY_XHAMSTER_ARTIFACT_HOST_POLICY.id, NINE_X_BUDDY_XHAMSTER_ARTIFACT_HOST_POLICY],
  [GETXHAMSTER_XHAMSTER_MEDIA_HOST_POLICY.id, GETXHAMSTER_XHAMSTER_MEDIA_HOST_POLICY],
  [SNAPYT_YOUTUBE_MEDIA_HOST_POLICY.id, SNAPYT_YOUTUBE_MEDIA_HOST_POLICY],
  [NOADSDL_YOUTUBE_MEDIA_HOST_POLICY.id, NOADSDL_YOUTUBE_MEDIA_HOST_POLICY],
  [COBALT_SELFHOSTED_OKRU_MEDIA_HOST_POLICY.id, COBALT_SELFHOSTED_OKRU_MEDIA_HOST_POLICY],
  [COBALT_SELFHOSTED_X_MEDIA_HOST_POLICY.id, COBALT_SELFHOSTED_X_MEDIA_HOST_POLICY],
  [COBALT_SELFHOSTED_INSTAGRAM_MEDIA_HOST_POLICY.id, COBALT_SELFHOSTED_INSTAGRAM_MEDIA_HOST_POLICY],
  [COBALT_SELFHOSTED_TIKTOK_MEDIA_HOST_POLICY.id, COBALT_SELFHOSTED_TIKTOK_MEDIA_HOST_POLICY],
  [COBALT_SELFHOSTED_FACEBOOK_MEDIA_HOST_POLICY.id, COBALT_SELFHOSTED_FACEBOOK_MEDIA_HOST_POLICY],
  [COBALT_SELFHOSTED_PINTEREST_MEDIA_HOST_POLICY.id, COBALT_SELFHOSTED_PINTEREST_MEDIA_HOST_POLICY],
  [COBALT_SELFHOSTED_VIMEO_MEDIA_HOST_POLICY.id, COBALT_SELFHOSTED_VIMEO_MEDIA_HOST_POLICY],
  [COBALT_SELFHOSTED_TUNNEL_MEDIA_HOST_POLICY.id, COBALT_SELFHOSTED_TUNNEL_MEDIA_HOST_POLICY],
  [COBALT_SELFHOSTED_PROCESSING_MEDIA_HOST_POLICY.id, COBALT_SELFHOSTED_PROCESSING_MEDIA_HOST_POLICY],
  [YTDLP_DAILYMOTION_DIRECT_HOST_POLICY.id, YTDLP_DAILYMOTION_DIRECT_HOST_POLICY],
  [YTDLP_DAILYMOTION_RELAY_HOST_POLICY.id, YTDLP_DAILYMOTION_RELAY_HOST_POLICY],
  [YTDLP_DAILYMOTION_ARTIFACT_POLICY.id, YTDLP_DAILYMOTION_ARTIFACT_POLICY],
  [YTDLP_YOUTUBE_DIRECT_HOST_POLICY.id, YTDLP_YOUTUBE_DIRECT_HOST_POLICY],
  [YTDLP_YOUTUBE_RELAY_HOST_POLICY.id, YTDLP_YOUTUBE_RELAY_HOST_POLICY],
  [YTDLP_YOUTUBE_ARTIFACT_POLICY.id, YTDLP_YOUTUBE_ARTIFACT_POLICY],
  [YTDLP_INSTAGRAM_ARTIFACT_POLICY.id, YTDLP_INSTAGRAM_ARTIFACT_POLICY],
  [YTDLP_OK_ARTIFACT_POLICY.id, YTDLP_OK_ARTIFACT_POLICY],
  [YTDLP_X_ARTIFACT_POLICY.id, YTDLP_X_ARTIFACT_POLICY],
  [YTDLP_STREAMABLE_ARTIFACT_POLICY.id, YTDLP_STREAMABLE_ARTIFACT_POLICY]
]);

export function getDeliveryHostPolicy(id: string): DeliveryHostPolicy | null {
  const policy = HOST_POLICIES.get(id);
  return policy ? DeliveryHostPolicySchema.parse(policy) : null;
}

export function assertDeliveryTargetPolicy(input: {
  providerId: string;
  mode: DeliveryMode;
  hostPolicyId: string;
  targetUrl: string;
}): URL {
  const policy = getDeliveryHostPolicy(input.hostPolicyId);
  if (!policy || policy.providerId !== input.providerId || !policy.modes.includes(input.mode)) {
    throw new Error("The delivery candidate does not match a reviewed host policy.");
  }
  const url = new URL(HttpsTargetUrlSchema.parse(input.targetUrl));
  if (url.port) {
    throw new Error("The delivery target must use the standard HTTPS port.");
  }
  const hostname = url.hostname.toLowerCase();
  const exactMatch = policy.hosts.includes(hostname);
  const suffixMatch = policy.hostSuffixes.some((suffix) => hostname !== suffix && hostname.endsWith(`.${suffix}`));
  if (!exactMatch && !suffixMatch) {
    throw new Error("The delivery target host is not allowed by its reviewed policy.");
  }
  if (
    policy.exactPaths.length > 0 &&
    !policy.exactPaths.includes(url.pathname)
  ) {
    throw new Error("The delivery target path is not allowed by its reviewed policy.");
  }
  if (
    policy.pathPrefixes.length > 0 &&
    !policy.pathPrefixes.some((prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`))
  ) {
    throw new Error("The delivery target path is not allowed by its reviewed policy.");
  }
  if (policy.rejectQueryParameters && [...url.searchParams.keys()].length > 0) {
    throw new Error("The delivery target query is not allowed by its reviewed policy.");
  }
  for (const [name, value] of Object.entries(policy.requiredQueryParameters)) {
    const values = url.searchParams.getAll(name);
    if (values.length !== 1 || values[0] !== value) {
      throw new Error("The delivery target query is not allowed by its reviewed policy.");
    }
  }
  for (const name of policy.requiredQueryKeys) {
    const values = url.searchParams.getAll(name);
    if (values.length !== 1 || !values[0]) {
      throw new Error("The delivery target query is not allowed by its reviewed policy.");
    }
  }
  if (policy.allowedQueryKeys.length > 0) {
    const allowed = new Set(policy.allowedQueryKeys);
    for (const name of url.searchParams.keys()) {
      if (!allowed.has(name)) {
        throw new Error("The delivery target query is not allowed by its reviewed policy.");
      }
    }
  }
  for (const [name, pattern] of Object.entries(policy.queryValuePatterns)) {
    const values = url.searchParams.getAll(name);
    if (values.length !== 1 || !new RegExp(pattern).test(values[0] ?? "")) {
      throw new Error("The delivery target query is not allowed by its reviewed policy.");
    }
  }
  if (policy.expiryQueryKey && policy.maximumFutureExpiryMs) {
    const expiresAt = Number(url.searchParams.get(policy.expiryQueryKey));
    const now = Date.now();
    if (!Number.isSafeInteger(expiresAt) || expiresAt <= now || expiresAt > now + policy.maximumFutureExpiryMs) {
      throw new Error("The delivery target expiry is outside its reviewed policy.");
    }
  }
  return url;
}

// Keep IPv4 and IPv6 rules in separate BlockLists. A mixed BlockList treats
// IPv4 input as an IPv4-mapped IPv6 address, which makes ::ffff:0:0/96 match
// every IPv4 address instead of only rejecting mapped IPv6 candidates.
const BLOCKED_IPV4_ADDRESSES = new BlockList();
const BLOCKED_IPV6_ADDRESSES = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4]
] as const) {
  BLOCKED_IPV4_ADDRESSES.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of [
  ["::", 128],
  ["::1", 128],
  ["::ffff:0:0", 96],
  ["64:ff9b::", 96],
  ["100::", 64],
  ["2001:2::", 48],
  ["2001:10::", 28],
  ["2001:20::", 28],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["fc00::", 7],
  ["fe80::", 10],
  ["ff00::", 8]
] as const) {
  BLOCKED_IPV6_ADDRESSES.addSubnet(network, prefix, "ipv6");
}

export function isPublicNetworkAddress(address: string, family: 4 | 6): boolean {
  return family === 4
    ? !BLOCKED_IPV4_ADDRESSES.check(address, "ipv4")
    : !BLOCKED_IPV6_ADDRESSES.check(address, "ipv6");
}

export type DeliveryDnsLookup = (
  hostname: string
) => Promise<readonly { address: string; family: 4 | 6 }[]>;

const defaultDeliveryDnsLookup: DeliveryDnsLookup = async (hostname) =>
  dnsLookup(hostname, { all: true, verbatim: true }) as Promise<
    readonly { address: string; family: 4 | 6 }[]
  >;

export async function assertPublicDeliveryDns(
  hostname: string,
  lookup: DeliveryDnsLookup = defaultDeliveryDnsLookup
): Promise<readonly { address: string; family: 4 | 6 }[]> {
  const addresses = await lookup(hostname);
  if (addresses.length === 0 || addresses.some(({ address, family }) => !isPublicNetworkAddress(address, family))) {
    throw new Error("The delivery target did not resolve exclusively to public addresses.");
  }
  return addresses;
}

export const CandidateEncryptionContextSchema = z.object({
  purpose: z.literal("delivery-candidate"),
  candidateId: DeliveryCandidateIdSchema,
  taskId: z.string().regex(/^tsk_[a-f0-9]{32}$/),
  formatId: z.string().min(1).max(160).regex(FORMAT_ID_PATTERN)
});
export type CandidateEncryptionContext = z.infer<typeof CandidateEncryptionContextSchema>;

export interface EnvelopeKeyMaterial {
  keyId: string;
  key: Uint8Array;
}

export interface EnvelopeKeyring {
  current(): EnvelopeKeyMaterial;
  get(keyId: string): Uint8Array | null;
}

export class StaticEnvelopeKeyring implements EnvelopeKeyring {
  private readonly keys = new Map<string, Buffer>();
  private readonly currentKeyId: string;

  constructor(entries: readonly EnvelopeKeyMaterial[], currentKeyId: string) {
    this.currentKeyId = EnvelopeKeyIdSchema.parse(currentKeyId);
    for (const entry of entries) {
      const keyId = EnvelopeKeyIdSchema.parse(entry.keyId);
      const key = Buffer.from(entry.key);
      if (key.byteLength !== 32) {
        throw new Error(`Envelope key ${keyId} must contain exactly 32 bytes.`);
      }
      if (this.keys.has(keyId)) {
        throw new Error(`Duplicate envelope key id: ${keyId}`);
      }
      this.keys.set(keyId, key);
    }
    if (!this.keys.has(this.currentKeyId)) {
      throw new Error("The current envelope key does not exist in the keyring.");
    }
  }

  current(): EnvelopeKeyMaterial {
    return {
      keyId: this.currentKeyId,
      key: Buffer.from(this.keys.get(this.currentKeyId) as Buffer)
    };
  }

  get(keyId: string): Uint8Array | null {
    const key = this.keys.get(keyId);
    return key ? Buffer.from(key) : null;
  }
}

export class EnvelopeDecryptionError extends Error {
  constructor() {
    super("The encrypted delivery candidate could not be decrypted.");
    this.name = "EnvelopeDecryptionError";
  }
}

function additionalAuthenticatedData(context: CandidateEncryptionContext): Buffer {
  const parsed = CandidateEncryptionContextSchema.parse(context);
  return Buffer.from(
    [parsed.purpose, parsed.candidateId, parsed.taskId, parsed.formatId].join("\u0000"),
    "utf8"
  );
}

export class AesGcmCandidateCipher {
  constructor(private readonly keyring: EnvelopeKeyring) {}

  seal(secret: CandidateSecret, context: CandidateEncryptionContext): EncryptedEnvelope {
    const payload = Buffer.from(JSON.stringify(CandidateSecretSchema.parse(secret)), "utf8");
    const { keyId, key } = this.keyring.current();
    if (key.byteLength !== 32) {
      throw new Error("The current envelope key must contain exactly 32 bytes.");
    }
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(additionalAuthenticatedData(context));
    const ciphertext = Buffer.concat([cipher.update(payload), cipher.final()]);
    return EncryptedEnvelopeSchema.parse({
      algorithm: "aes-256-gcm",
      keyId,
      iv: iv.toString("base64url"),
      ciphertext: ciphertext.toString("base64url"),
      authTag: cipher.getAuthTag().toString("base64url")
    });
  }

  open(envelope: EncryptedEnvelope, context: CandidateEncryptionContext): CandidateSecret {
    try {
      const parsed = EncryptedEnvelopeSchema.parse(envelope);
      const key = this.keyring.get(parsed.keyId);
      if (!key || key.byteLength !== 32) {
        throw new Error("Unknown envelope key.");
      }
      const decipher = createDecipheriv(
        "aes-256-gcm",
        key,
        Buffer.from(parsed.iv, "base64url")
      );
      decipher.setAAD(additionalAuthenticatedData(context));
      decipher.setAuthTag(Buffer.from(parsed.authTag, "base64url"));
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(parsed.ciphertext, "base64url")),
        decipher.final()
      ]);
      return CandidateSecretSchema.parse(JSON.parse(plaintext.toString("utf8")));
    } catch {
      throw new EnvelopeDecryptionError();
    }
  }
}

export function createStaticCandidateCipher(
  keyId: string,
  encodedKey: string
): AesGcmCandidateCipher {
  if (!/^[A-Za-z0-9_-]+$/.test(encodedKey)) {
    throw new Error("The delivery encryption key must use canonical base64url encoding.");
  }
  const key = Buffer.from(encodedKey, "base64url");
  if (key.byteLength !== 32 || key.toString("base64url") !== encodedKey) {
    throw new Error("The delivery encryption key must encode exactly 32 bytes.");
  }
  return new AesGcmCandidateCipher(new StaticEnvelopeKeyring([{ keyId, key }], keyId));
}

export function createDeliveryToken(): string {
  return DeliveryTokenSchema.parse(`dlt_${randomBytes(32).toString("base64url")}`);
}

export function hashDeliveryToken(token: string): Buffer {
  return createHash("sha256").update(DeliveryTokenSchema.parse(token), "utf8").digest();
}
