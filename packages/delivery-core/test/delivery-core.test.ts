import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  AesGcmCandidateCipher,
  assertDeliveryTargetPolicy,
  assertPublicDeliveryDns,
  CompleteProviderResolutionSchema,
  createDeliveryToken,
  DeliveryCandidateInputSchema,
  DeliveryTokenSchema,
  EnvelopeDecryptionError,
  getDeliveryHostPolicy,
  hashDeliveryToken,
  isPublicNetworkAddress,
  ProviderResolutionSchema,
  StaticEnvelopeKeyring,
  type CandidateEncryptionContext,
  type EncryptedEnvelope
} from "../src/index";

const context: CandidateEncryptionContext = {
  purpose: "delivery-candidate",
  candidateId: "dvc_11111111111111111111111111111111",
  taskId: "tsk_22222222222222222222222222222222",
  formatId: "fmt_33333333333333333333"
};

function createCipher() {
  return new AesGcmCandidateCipher(
    new StaticEnvelopeKeyring([{ keyId: "local-v1", key: randomBytes(32) }], "local-v1")
  );
}

function normalizedResult() {
  return {
    schemaVersion: "1.0" as const,
    source: { platform: "x", canonicalUrl: "https://x.com/example/status/123" },
    media: {
      id: "media-1",
      title: "Authorized fixture",
      author: null,
      thumbnailUrl: null,
      durationSeconds: null,
      isLive: false
    },
    formats: [
      {
        id: context.formatId,
        container: "mp4",
        mimeType: "video/mp4",
        quality: "720p",
        width: null,
        height: 720,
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
      provider: "fixture-provider",
      kind: "site-adapter" as const,
      cacheHit: false,
      resolvedAt: "2026-08-04T12:00:00.000Z"
    },
    warnings: []
  };
}

describe("delivery candidate schemas", () => {
  it("accepts a complete internal provider resolution", () => {
    const resolution = CompleteProviderResolutionSchema.parse({
      result: normalizedResult(),
      candidates: [
        {
          formatId: context.formatId,
          mode: "redirect",
          targetUrl: "https://media.example.test/video.mp4?token=secret",
          hostPolicyId: "fixture-media-v1",
          expiresAt: "2026-08-04T12:10:00.000Z",
          secretHeaders: {}
        }
      ]
    });
    expect(resolution.candidates).toHaveLength(1);
  });

  it("rejects orphaned, duplicate, and missing candidates", () => {
    const candidate = {
      formatId: "fmt_orphan",
      mode: "redirect",
      targetUrl: "https://media.example.test/video.mp4",
      hostPolicyId: "fixture-media-v1",
      expiresAt: "2026-08-04T12:10:00.000Z",
      secretHeaders: {}
    };
    expect(() =>
      ProviderResolutionSchema.parse({
        result: normalizedResult(),
        candidates: [candidate, candidate]
      })
    ).toThrow();
    expect(() =>
      CompleteProviderResolutionSchema.parse({ result: normalizedResult(), candidates: [] })
    ).toThrow();
  });

  it("rejects unsafe targets and transport headers", () => {
    expect(() =>
      DeliveryCandidateInputSchema.parse({
        formatId: context.formatId,
        mode: "redirect",
        targetUrl: "http://user:password@media.example.test/video.mp4",
        hostPolicyId: "fixture-media-v1",
        expiresAt: "2026-08-04T12:10:00.000Z",
        secretHeaders: { Host: "internal.example" }
      })
    ).toThrow();
  });
});

describe("candidate envelope encryption", () => {
  it("round-trips a candidate secret without exposing plaintext in the envelope", () => {
    const cipher = createCipher();
    const secret = {
      targetUrl: "https://media.example.test/video.mp4?token=highly-sensitive",
      secretHeaders: { Authorization: "Bearer fixture-secret" }
    };
    const envelope = cipher.seal(secret, context);

    expect(JSON.stringify(envelope)).not.toContain("highly-sensitive");
    expect(JSON.stringify(envelope)).not.toContain("fixture-secret");
    expect(cipher.open(envelope, context)).toEqual(secret);
  });

  it("rejects ciphertext tampering and context substitution with one generic error", () => {
    const cipher = createCipher();
    const envelope = cipher.seal(
      { targetUrl: "https://media.example.test/video.mp4", secretHeaders: {} },
      context
    );
    const tamperedBytes = Buffer.from(envelope.ciphertext, "base64url");
    tamperedBytes[0] = (tamperedBytes[0] ?? 0) ^ 1;
    const tampered: EncryptedEnvelope = {
      ...envelope,
      ciphertext: tamperedBytes.toString("base64url")
    };
    expect(() => cipher.open(tampered, context)).toThrow(EnvelopeDecryptionError);
    expect(() =>
      cipher.open(envelope, { ...context, formatId: "fmt_44444444444444444444" })
    ).toThrow(EnvelopeDecryptionError);
  });

  it("rejects invalid key sizes and unknown current keys", () => {
    expect(() =>
      new StaticEnvelopeKeyring([{ keyId: "bad", key: randomBytes(16) }], "bad")
    ).toThrow(/32 bytes/);
    expect(() =>
      new StaticEnvelopeKeyring([{ keyId: "local-v1", key: randomBytes(32) }], "missing")
    ).toThrow(/does not exist/);
  });
});

describe("opaque delivery tokens", () => {
  it("creates high-entropy tokens and stores only stable hashes", () => {
    const first = createDeliveryToken();
    const second = createDeliveryToken();
    expect(DeliveryTokenSchema.parse(first)).toBe(first);
    expect(second).not.toBe(first);
    expect(hashDeliveryToken(first)).toHaveLength(32);
    expect(hashDeliveryToken(first)).toEqual(hashDeliveryToken(first));
    expect(hashDeliveryToken(second)).not.toEqual(hashDeliveryToken(first));
  });
});

describe("reviewed delivery network policy", () => {
  it("derives browser handoff from the reviewed policy", () => {
    expect(getDeliveryHostPolicy("fdown-isuru-facebook-media-v2")?.browserHandoff).toBe("cors-download");
    expect(getDeliveryHostPolicy("fdown-isuru-facebook-media-v1")?.browserHandoff).toBe("navigate");
    expect(getDeliveryHostPolicy("twittersaver-media-v1")?.browserHandoff).toBe("navigate");
    expect(getDeliveryHostPolicy("socialdownloader-space-facebook-media-v1")?.browserHandoff).toBe("navigate");
    expect(getDeliveryHostPolicy("socialdownloader-space-x-media-v1")?.browserHandoff).toBe("navigate");
    expect(getDeliveryHostPolicy("socialdownloader-space-tiktok-media-v1")?.browserHandoff).toBe("navigate");
    expect(getDeliveryHostPolicy("pinterest-videodownloader-pinterest-media-v1")?.browserHandoff).toBe("navigate");
    expect(getDeliveryHostPolicy("viddown-net-vimeo-media-v1")?.browserHandoff).toBe("navigate");
    expect(getDeliveryHostPolicy("vidomon-okru-media-v1")?.browserHandoff).toBe("navigate");
    expect(getDeliveryHostPolicy("locoloader-xhamster-media-v1")?.browserHandoff).toBe("navigate");
    expect(getDeliveryHostPolicy("9xbuddy-xhamster-artifact-v1")?.browserHandoff).toBe("navigate");
    expect(getDeliveryHostPolicy("getxhamster-xhamster-media-v1")?.browserHandoff).toBe("cors-download");
    expect(getDeliveryHostPolicy("snapyt-app-youtube-media-v1")?.browserHandoff).toBe("navigate");
    expect(getDeliveryHostPolicy("noadsdl-youtube-media-v1")?.browserHandoff).toBe("navigate");
    expect(getDeliveryHostPolicy("cobalt-selfhosted-okru-media-v1")?.browserHandoff).toBe("navigate");
    expect(getDeliveryHostPolicy("cobalt-selfhosted-okru-media-v1")?.hostSuffixes).toEqual(["okcdn.ru"]);
    expect(getDeliveryHostPolicy("cobalt-selfhosted-x-media-v1")?.browserHandoff).toBe("navigate");
    expect(getDeliveryHostPolicy("ytdlp-dailymotion-relay-v1")?.browserHandoff).toBe("server-download");
    expect(getDeliveryHostPolicy("ytdlp-dailymotion-artifact-v1")).toMatchObject({
      modes: ["temporary-object"], browserHandoff: "server-download",
      artifact: { rootId: "ytdlp-artifacts-v1", maximumBytes: 300 * 1_024 * 1_024 }
    });
    expect(getDeliveryHostPolicy("ytdlp-youtube-artifact-v1")).toMatchObject({
      modes: ["temporary-object"], browserHandoff: "server-download",
      artifact: { rootId: "ytdlp-artifacts-v1", maximumBytes: 300 * 1_024 * 1_024 }
    });
    expect(getDeliveryHostPolicy("ytdlp-streamable-artifact-v1")).toMatchObject({
      modes: ["temporary-object"], browserHandoff: "server-download", hosts: [], hostSuffixes: [],
      artifact: { rootId: "ytdlp-artifacts-v1", maximumBytes: 300 * 1_024 * 1_024, allowedMimeTypes: ["video/mp4"] }
    });
    expect(getDeliveryHostPolicy("ytdlp-streamable-direct-v1")).toBeNull();
    expect(getDeliveryHostPolicy("ytdlp-instagram-artifact-v1")).toMatchObject({
      modes:["temporary-object"],hosts:[],hostSuffixes:[],browserHandoff:"server-download",
      artifact:{maximumBytes:96_000_000,allowedMimeTypes:["video/mp4"]}
    });
    expect(getDeliveryHostPolicy("ytdlp-instagram-direct-v1")).toBeNull();
    expect(getDeliveryHostPolicy("ytdlp-instagram-relay-v1")).toBeNull();
    expect(getDeliveryHostPolicy("ytdlp-streamable-relay-v1")).toBeNull();
    expect(getDeliveryHostPolicy("ytdlp-dailymotion-relay-v1")?.relay?.maximumBytes).toBe(300 * 1_024 * 1_024);
  });

  it("keeps yt-dlp direct and relay targets inside reviewed CDN boundaries", () => {
    expect(assertDeliveryTargetPolicy({ providerId: "ytdlp-isolated", mode: "proxy",
      hostPolicyId: "ytdlp-dailymotion-relay-v1", targetUrl: "https://vod-progressive.akamaized.net/video.mp4" }).hostname)
      .toBe("vod-progressive.akamaized.net");
    expect(assertDeliveryTargetPolicy({ providerId: "ytdlp-isolated", mode: "redirect",
      hostPolicyId: "ytdlp-youtube-direct-v1", targetUrl: "https://rr1.googlevideo.com/videoplayback?id=fixture" }).hostname)
      .toBe("rr1.googlevideo.com");
    for (const targetUrl of ["https://googlevideo.com/video", "https://evilgooglevideo.com/video", "http://rr1.googlevideo.com/video", "https://rr1.googlevideo.com:8443/video"]) {
      expect(() => assertDeliveryTargetPolicy({ providerId: "ytdlp-isolated", mode: "redirect",
        hostPolicyId: "ytdlp-youtube-direct-v1", targetUrl })).toThrow();
    }
  });

  it("allows only reviewed Vidomon OK CDN subdomains", () => {
    expect(assertDeliveryTargetPolicy({
      providerId: "vidomon", mode: "redirect", hostPolicyId: "vidomon-okru-media-v1",
      targetUrl: "https://vd1.okcdn.ru/video?id=fixture"
    }).hostname).toBe("vd1.okcdn.ru");
    for (const targetUrl of [
      "https://okcdn.ru/video", "https://evilokcdn.ru/video",
      "https://okcdn.ru.example.com/video", "http://vd1.okcdn.ru/video",
      "https://user:pass@vd1.okcdn.ru/video", "https://vd1.okcdn.ru:8443/video"
    ]) {
      expect(() => assertDeliveryTargetPolicy({
        providerId: "vidomon", mode: "redirect", hostPolicyId: "vidomon-okru-media-v1", targetUrl
      })).toThrow();
    }
  });

  it("limits NoAdsDL to its reviewed generated-file path", () => {
    const valid = "https://noadsdl.com/api/free-download/file/0123456789abcdef0123456789abcdef";
    expect(assertDeliveryTargetPolicy({
      providerId: "noadsdl",
      mode: "redirect",
      hostPolicyId: "noadsdl-youtube-media-v1",
      targetUrl: valid
    }).hostname).toBe("noadsdl.com");
    for (const targetUrl of [
      "http://noadsdl.com/api/free-download/file/0123456789abcdef",
      "https://www.noadsdl.com/api/free-download/file/0123456789abcdef",
      "https://evil.noadsdl.com/api/free-download/file/0123456789abcdef",
      "https://user:pass@noadsdl.com/api/free-download/file/0123456789abcdef",
      "https://noadsdl.com:8443/api/free-download/file/0123456789abcdef",
      "https://noadsdl.com/api/free-download/status/0123456789abcdef",
      "https://noadsdl.com/api/free-download/file/0123456789abcdef?token=fixture"
    ]) {
      expect(() => assertDeliveryTargetPolicy({
        providerId: "noadsdl",
        mode: "redirect",
        hostPolicyId: "noadsdl-youtube-media-v1",
        targetUrl
      })).toThrow();
    }
  });

  it("limits SnapYT delivery to the exact force-download action and query schema", () => {
    for (const targetUrl of [
      "https://www.snapyt.app/wp-admin/admin-ajax.php?action=snapyt_force_download&pid=fixture&fmt=18&nonce=fixture",
      "https://www.snapyt.app/wp-admin/admin-ajax.php?action=snapyt_force_download&pid=fixture&fmt=0&nonce=fixture"
    ]) {
      expect(assertDeliveryTargetPolicy({
        providerId: "snapyt-app",
        mode: "redirect",
        hostPolicyId: "snapyt-app-youtube-media-v1",
        targetUrl
      }).hostname).toBe("www.snapyt.app");
    }
    for (const targetUrl of [
      "https://snapyt.app/wp-admin/admin-ajax.php?action=snapyt_force_download&pid=fixture&fmt=18&nonce=fixture",
      "https://evil.www.snapyt.app/wp-admin/admin-ajax.php?action=snapyt_force_download&pid=fixture&fmt=18&nonce=fixture",
      "http://www.snapyt.app/wp-admin/admin-ajax.php?action=snapyt_force_download&pid=fixture&fmt=18&nonce=fixture",
      "https://user:pass@www.snapyt.app/wp-admin/admin-ajax.php?action=snapyt_force_download&pid=fixture&fmt=18&nonce=fixture",
      "https://www.snapyt.app:8443/wp-admin/admin-ajax.php?action=snapyt_force_download&pid=fixture&fmt=18&nonce=fixture",
      "https://www.snapyt.app/other?action=snapyt_force_download&pid=fixture&fmt=18&nonce=fixture",
      "https://www.snapyt.app/wp-admin/admin-ajax.php?action=other&pid=fixture&fmt=18&nonce=fixture",
      "https://www.snapyt.app/wp-admin/admin-ajax.php?action=snapyt_force_download&pid=fixture&fmt=18",
      "https://www.snapyt.app/wp-admin/admin-ajax.php?action=snapyt_force_download&pid=fixture&fmt=18&nonce=fixture&next=unexpected",
      "https://www.snapyt.app/wp-admin/admin-ajax.php?action=snapyt_force_download&action=snapyt_force_download&pid=fixture&fmt=18&nonce=fixture"
    ]) {
      expect(() => assertDeliveryTargetPolicy({
        providerId: "snapyt-app",
        mode: "redirect",
        hostPolicyId: "snapyt-app-youtube-media-v1",
        targetUrl
      })).toThrow();
    }
  });

  it("limits GetXHamster media to reviewed xhcdn and ahcdn subdomains", () => {
    for (const targetUrl of [
      "https://video7.xhcdn.com/fixture/video.mp4?token=fixture",
      "https://ip123.ahcdn.com/fixture/video.mp4?token=fixture"
    ]) {
      expect(assertDeliveryTargetPolicy({
        providerId: "getxhamster",
        mode: "redirect",
        hostPolicyId: "getxhamster-xhamster-media-v1",
        targetUrl
      }).protocol).toBe("https:");
    }
    for (const targetUrl of [
      "https://xhcdn.com/fixture/video.mp4",
      "https://ahcdn.com/fixture/video.mp4",
      "https://video7.xhcdn.com.attacker.example/fixture/video.mp4",
      "https://ip123.ahcdn.com.attacker.example/fixture/video.mp4",
      "http://video7.xhcdn.com/fixture/video.mp4",
      "https://user:pass@video7.xhcdn.com/fixture/video.mp4",
      "https://video7.xhcdn.com:8443/fixture/video.mp4"
    ]) {
      expect(() => assertDeliveryTargetPolicy({
        providerId: "getxhamster",
        mode: "redirect",
        hostPolicyId: "getxhamster-xhamster-media-v1",
        targetUrl
      })).toThrow();
    }
  });

  it("allows only the exact 9xBuddy xHamster artifact host", () => {
    expect(assertDeliveryTargetPolicy({
      providerId: "9xbuddy",
      mode: "redirect",
      hostPolicyId: "9xbuddy-xhamster-artifact-v1",
      targetUrl: "https://ab.9xbud.com/download/fixture.mp4?token=fixture"
    }).hostname).toBe("ab.9xbud.com");
    for (const targetUrl of [
      "https://9xbud.com/download/fixture.mp4",
      "https://evil.ab.9xbud.com/download/fixture.mp4",
      "https://ab.9xbud.com.attacker.example/download/fixture.mp4",
      "http://ab.9xbud.com/download/fixture.mp4",
      "https://user:pass@ab.9xbud.com/download/fixture.mp4",
      "https://ab.9xbud.com:8443/download/fixture.mp4"
    ]) {
      expect(() => assertDeliveryTargetPolicy({
        providerId: "9xbuddy",
        mode: "redirect",
        hostPolicyId: "9xbuddy-xhamster-artifact-v1",
        targetUrl
      })).toThrow();
    }
  });

  it("limits LocoLoader delivery to reviewed xhcdn hosts", () => {
    expect(assertDeliveryTargetPolicy({
      providerId: "locoloader",
      mode: "redirect",
      hostPolicyId: "locoloader-xhamster-media-v1",
      targetUrl: "https://video7.xhcdn.com/path/video.mp4?token=redacted"
    }).hostname).toBe("video7.xhcdn.com");
    for (const targetUrl of [
      "https://xhcdn.com/path/video.mp4",
      "https://video7.xhcdn.com.attacker.example/path/video.mp4",
      "http://video7.xhcdn.com/path/video.mp4",
      "https://user:pass@video7.xhcdn.com/path/video.mp4",
      "https://video7.xhcdn.com:8443/path/video.mp4"
    ]) {
      expect(() => assertDeliveryTargetPolicy({
        providerId: "locoloader",
        mode: "redirect",
        hostPolicyId: "locoloader-xhamster-media-v1",
        targetUrl
      })).toThrow();
    }
  });

  it("allows only the exact reviewed VidDown Vimeo media host", () => {
    expect(assertDeliveryTargetPolicy({
      providerId: "viddown-net",
      mode: "redirect",
      hostPolicyId: "viddown-net-vimeo-media-v1",
      targetUrl: "https://player.vimeo.com/video/fixture.mp4?token=fixture"
    }).hostname).toBe("player.vimeo.com");
    for (const targetUrl of [
      "https://vimeo.com/video/fixture.mp4",
      "https://evil.player.vimeo.com/video/fixture.mp4",
      "http://player.vimeo.com/video/fixture.mp4",
      "https://user:pass@player.vimeo.com/video/fixture.mp4",
      "https://player.vimeo.com:8443/video/fixture.mp4"
    ]) {
      expect(() => assertDeliveryTargetPolicy({
        providerId: "viddown-net",
        mode: "redirect",
        hostPolicyId: "viddown-net-vimeo-media-v1",
        targetUrl
      })).toThrow();
    }
  });

  it("allows only the reviewed Pinterest Video Downloader media host", () => {
    expect(assertDeliveryTargetPolicy({
      providerId: "pinterest-videodownloader",
      mode: "redirect",
      hostPolicyId: "pinterest-videodownloader-pinterest-media-v1",
      targetUrl: "https://v1.pinimg.com/videos/iht/expMp4/fixture.mp4"
    }).hostname).toBe("v1.pinimg.com");
    for (const targetUrl of [
      "https://i.pinimg.com/videos/iht/expMp4/fixture.mp4",
      "https://pinimg.com/videos/iht/expMp4/fixture.mp4",
      "https://evil.v1.pinimg.com/videos/iht/expMp4/fixture.mp4",
      "http://v1.pinimg.com/videos/iht/expMp4/fixture.mp4",
      "https://user:pass@v1.pinimg.com/videos/iht/expMp4/fixture.mp4"
    ]) {
      expect(() => assertDeliveryTargetPolicy({
        providerId: "pinterest-videodownloader",
        mode: "redirect",
        hostPolicyId: "pinterest-videodownloader-pinterest-media-v1",
        targetUrl
      })).toThrow();
    }
  });

  it("allows only the exact reviewed SocialDownloader Facebook stream host", () => {
    expect(assertDeliveryTargetPolicy({
      providerId: "socialdownloader-space",
      mode: "redirect",
      hostPolicyId: "socialdownloader-space-facebook-media-v1",
      targetUrl: "https://www.socialdownloader.space/api/video?token=fixture"
    }).hostname).toBe("www.socialdownloader.space");
    for (const targetUrl of [
      "https://socialdownloader.space/api/video?token=fixture",
      "https://evil.socialdownloader.space/api/video?token=fixture",
      "https://www.socialdownloader.space/api/download?token=fixture",
      "http://www.socialdownloader.space/api/video?token=fixture",
      "https://user:pass@www.socialdownloader.space/api/video?token=fixture"
    ]) {
      expect(() => assertDeliveryTargetPolicy({
        providerId: "socialdownloader-space",
        mode: "redirect",
        hostPolicyId: "socialdownloader-space-facebook-media-v1",
        targetUrl
      })).toThrow();
    }
  });

  it.each([
    ["x", "socialdownloader-space-x-media-v1"],
    ["tiktok", "socialdownloader-space-tiktok-media-v1"]
  ])("allows only the exact reviewed SocialDownloader %s stream host", (_platform, hostPolicyId) => {
    expect(assertDeliveryTargetPolicy({
      providerId: "socialdownloader-space",
      mode: "redirect",
      hostPolicyId,
      targetUrl: "https://www.socialdownloader.space/api/video?token=fixture"
    }).hostname).toBe("www.socialdownloader.space");
    for (const targetUrl of [
      "https://socialdownloader.space/api/video?token=fixture",
      "https://evil.socialdownloader.space/api/video?token=fixture",
      "https://www.socialdownloader.space/api/download?token=fixture",
      "http://www.socialdownloader.space/api/video?token=fixture",
      "https://user:pass@www.socialdownloader.space/api/video?token=fixture"
    ]) {
      expect(() => assertDeliveryTargetPolicy({
        providerId: "socialdownloader-space",
        mode: "redirect",
        hostPolicyId,
        targetUrl
      })).toThrow();
    }
  });
  it("keeps Cobalt source-CDN policies narrow and provider-specific", () => {
    expect(assertDeliveryTargetPolicy({
      providerId: "cobalt-selfhosted",
      mode: "redirect",
      hostPolicyId: "cobalt-selfhosted-x-media-v1",
      targetUrl: "https://video.twimg.com/ext_tw_video/fixture.mp4"
    }).hostname).toBe("video.twimg.com");
    expect(assertDeliveryTargetPolicy({
      providerId: "cobalt-selfhosted",
      mode: "redirect",
      hostPolicyId: "cobalt-selfhosted-okru-media-v1",
      targetUrl: "https://video.okcdn.ru/fixture/video.mp4"
    }).hostname).toBe("video.okcdn.ru");
    for (const targetUrl of [
      "https://twimg.com/ext_tw_video/fixture.mp4",
      "https://evil.video.twimg.com/fixture.mp4",
      "http://video.twimg.com/fixture.mp4",
      "https://user:pass@video.twimg.com/fixture.mp4",
      "https://video.twimg.com:8443/fixture.mp4"
    ]) {
      expect(() => assertDeliveryTargetPolicy({
        providerId: "cobalt-selfhosted",
        mode: "redirect",
        hostPolicyId: "cobalt-selfhosted-x-media-v1",
        targetUrl
      })).toThrow();
    }
  });

  it("accepts only short-lived, exact Cobalt tunnel descriptors", () => {
    const exp = String(Date.now() + 120_000);
    const query = `id=${"a".repeat(21)}&exp=${exp}&sig=${"b".repeat(43)}&sec=${"c".repeat(43)}&iv=${"d".repeat(22)}`;
    expect(assertDeliveryTargetPolicy({
      providerId: "cobalt-selfhosted",
      mode: "proxy",
      hostPolicyId: "cobalt-selfhosted-tunnel-media-v1",
      targetUrl: `https://media.tikdd.cc/tunnel?${query}`
    }).hostname).toBe("media.tikdd.cc");
    expect(getDeliveryHostPolicy("cobalt-selfhosted-processing-media-v1")?.browserHandoff)
      .toBe("client-process");

    for (const targetUrl of [
      `https://media.tikdd.cc/?${query}`,
      `https://evil.media.tikdd.cc/tunnel?${query}`,
      `http://media.tikdd.cc/tunnel?${query}`,
      `https://media.tikdd.cc/tunnel?${query}&extra=1`,
      `https://media.tikdd.cc/tunnel?${query.replace(/exp=\d+/, `exp=${Date.now() + 600_000}`)}`
    ]) {
      expect(() => assertDeliveryTargetPolicy({
        providerId: "cobalt-selfhosted",
        mode: "proxy",
        hostPolicyId: "cobalt-selfhosted-tunnel-media-v1",
        targetUrl
      })).toThrow();
    }
  });

  it("allows only the exact reviewed TwitterSaver media host", () => {
    expect(
      assertDeliveryTargetPolicy({
        providerId: "twittersaver",
        mode: "redirect",
        hostPolicyId: "twittersaver-media-v1",
        targetUrl: "https://dl.snapcdn.app/fixture/video.mp4"
      }).hostname
    ).toBe("dl.snapcdn.app");
    expect(() =>
      assertDeliveryTargetPolicy({
        providerId: "twittersaver",
        mode: "redirect",
        hostPolicyId: "twittersaver-media-v1",
        targetUrl: "https://evil.dl.snapcdn.app/video.mp4"
      })
    ).toThrow(/not allowed/);
  });

  it("rejects private, loopback, link-local, documentation, and mapped addresses", async () => {
    expect(isPublicNetworkAddress("8.8.8.8", 4)).toBe(true);
    expect(isPublicNetworkAddress("2606:4700:4700::1111", 6)).toBe(true);
    expect(isPublicNetworkAddress("10.0.0.1", 4)).toBe(false);
    expect(isPublicNetworkAddress("127.0.0.1", 4)).toBe(false);
    expect(isPublicNetworkAddress("169.254.169.254", 4)).toBe(false);
    expect(isPublicNetworkAddress("203.0.113.10", 4)).toBe(false);
    expect(isPublicNetworkAddress("::ffff:127.0.0.1", 6)).toBe(false);
    await expect(
      assertPublicDeliveryDns("dl.snapcdn.app", async () => [
        { address: "8.8.8.8", family: 4 },
        { address: "127.0.0.1", family: 4 }
      ])
    ).rejects.toThrow(/exclusively to public/);
  });

  it("allows only the exact reviewed SSSTwitter media host", () => {
    expect(
      assertDeliveryTargetPolicy({
        providerId: "ssstwitter",
        mode: "redirect",
        hostPolicyId: "ssstwitter-media-v1",
        targetUrl: "https://ssscdn.io/fixture/video.mp4"
      }).hostname
    ).toBe("ssscdn.io");

    for (const targetUrl of [
      "https://media.ssscdn.io/fixture/video.mp4",
      "https://ssscdn.io.example.test/fixture/video.mp4"
    ]) {
      expect(() =>
        assertDeliveryTargetPolicy({
          providerId: "ssstwitter",
          mode: "redirect",
          hostPolicyId: "ssstwitter-media-v1",
          targetUrl
        })
      ).toThrow(/not allowed/);
    }

    expect(() =>
      assertDeliveryTargetPolicy({
        providerId: "twittersaver",
        mode: "redirect",
        hostPolicyId: "ssstwitter-media-v1",
        targetUrl: "https://ssscdn.io/fixture/video.mp4"
      })
    ).toThrow(/reviewed host policy/);
  });

  it("versions the reviewed Instagram CDN suffixes for SaveFromIns", () => {
    for (const targetUrl of [
      "https://scontent-iad3-1.cdninstagram.com/fixture/video.mp4",
      "https://instagram.fsjc1-4.fna.fbcdn.net/fixture/video.mp4"
    ]) {
      expect(
        assertDeliveryTargetPolicy({
          providerId: "savefromins",
          mode: "redirect",
          hostPolicyId: "savefromins-instagram-media-v2",
          targetUrl
        }).hostname
      ).toBe(new URL(targetUrl).hostname);
    }

    expect(
      assertDeliveryTargetPolicy({
        providerId: "savefromins",
        mode: "redirect",
        hostPolicyId: "savefromins-instagram-media-v1",
        targetUrl: "https://scontent-iad3-1.cdninstagram.com/fixture/video.mp4"
      }).hostname
    ).toBe("scontent-iad3-1.cdninstagram.com");

    expect(() =>
      assertDeliveryTargetPolicy({
        providerId: "savefromins",
        mode: "redirect",
        hostPolicyId: "savefromins-instagram-media-v1",
        targetUrl: "https://instagram.fsjc1-4.fna.fbcdn.net/fixture/video.mp4"
      })
    ).toThrow(/not allowed/);

    for (const targetUrl of [
      "https://cdninstagram.com/fixture/video.mp4",
      "https://cdninstagram.com.example.test/fixture/video.mp4",
      "https://evilcdninstagram.com/fixture/video.mp4",
      "https://fna.fbcdn.net/fixture/video.mp4",
      "https://fna.fbcdn.net.example.test/fixture/video.mp4",
      "https://evilfna.fbcdn.net/fixture/video.mp4",
      "https://static.xx.fbcdn.net/fixture/video.mp4"
    ]) {
      expect(() =>
        assertDeliveryTargetPolicy({
          providerId: "savefromins",
          mode: "redirect",
          hostPolicyId: "savefromins-instagram-media-v2",
          targetUrl
        })
      ).toThrow(/not allowed/);
    }
  });

  it("allows only reviewed TikCD TikTok CDN subdomains", () => {
    expect(getDeliveryHostPolicy("tikcd-tiktok-media-v1")?.browserHandoff).toBe("cors-download");
    expect(assertDeliveryTargetPolicy({
      providerId: "tikcd",
      mode: "redirect",
      hostPolicyId: "tikcd-tiktok-media-v1",
      targetUrl: "https://v19.tiktokcdn-us.com/fixture/video?mime_type=video_mp4"
    }).hostname).toBe("v19.tiktokcdn-us.com");
    for (const targetUrl of [
      "https://tiktokcdn-us.com/fixture/video.mp4",
      "https://evil.tiktokcdn-us.com.example.test/fixture/video.mp4",
      "https://v19.tiktokcdn.com/fixture/video.mp4"
    ]) {
      expect(() => assertDeliveryTargetPolicy({
        providerId: "tikcd",
        mode: "redirect",
        hostPolicyId: "tikcd-tiktok-media-v1",
        targetUrl
      })).toThrow(/not allowed/);
    }
  });

  it("allows only the reviewed FDown Isuru Facebook CDN suffix", () => {
    expect(assertDeliveryTargetPolicy({
      providerId: "fdown-isuru",
      mode: "redirect",
      hostPolicyId: "fdown-isuru-facebook-media-v1",
      targetUrl: "https://video-720.fna.fbcdn.net/fixture/video.mp4"
    }).hostname).toBe("video-720.fna.fbcdn.net");
    for (const targetUrl of [
      "https://fna.fbcdn.net/fixture/video.mp4",
      "https://video.fbcdn.net/fixture/video.mp4",
      "https://video.fna.fbcdn.net.example.test/fixture/video.mp4",
      "https://evilfna.fbcdn.net/fixture/video.mp4",
      "http://video.fna.fbcdn.net/fixture/video.mp4",
      "https://video.fna.fbcdn.net:8443/fixture/video.mp4"
    ]) {
      expect(() => assertDeliveryTargetPolicy({
        providerId: "fdown-isuru",
        mode: "redirect",
        hostPolicyId: "fdown-isuru-facebook-media-v1",
        targetUrl
      })).toThrow();
    }
  });

  it("allows real FDown Isuru fbcdn subdomains in policy v2", () => {
    expect(assertDeliveryTargetPolicy({
      providerId: "fdown-isuru",
      mode: "redirect",
      hostPolicyId: "fdown-isuru-facebook-media-v2",
      targetUrl: "https://video-edge.fbcdn.net/fixture/video.mp4"
    }).hostname).toBe("video-edge.fbcdn.net");
    expect(assertDeliveryTargetPolicy({
      providerId: "fdown-isuru",
      mode: "redirect",
      hostPolicyId: "fdown-isuru-facebook-media-v2",
      targetUrl: "https://video-720.fna.fbcdn.net/fixture/video.mp4"
    }).hostname).toBe("video-720.fna.fbcdn.net");
    for (const targetUrl of [
      "https://fbcdn.net/fixture/video.mp4",
      "https://evilfbcdn.net/fixture/video.mp4",
      "https://video.fbcdn.net.example.test/fixture/video.mp4",
      "http://video.fbcdn.net/fixture/video.mp4",
      "https://video.fbcdn.net:8443/fixture/video.mp4",
      "https://user:pass@video.fbcdn.net/fixture/video.mp4"
    ]) {
      expect(() => assertDeliveryTargetPolicy({
        providerId: "fdown-isuru",
        mode: "redirect",
        hostPolicyId: "fdown-isuru-facebook-media-v2",
        targetUrl
      })).toThrow();
    }
  });

  it("allows only the exact reviewed SnapTik Monster media host", () => {
    expect(
      assertDeliveryTargetPolicy({
        providerId: "snaptik-monster",
        mode: "redirect",
        hostPolicyId: "snaptik-monster-tiktok-media-v1",
        targetUrl: "https://tikcdn.beubagah.com/fixture/video.mp4"
      }).hostname
    ).toBe("tikcdn.beubagah.com");

    for (const targetUrl of [
      "https://media.tikcdn.beubagah.com/fixture/video.mp4",
      "https://tikcdn.beubagah.com.example.test/fixture/video.mp4"
    ]) {
      expect(() =>
        assertDeliveryTargetPolicy({
          providerId: "snaptik-monster",
          mode: "redirect",
          hostPolicyId: "snaptik-monster-tiktok-media-v1",
          targetUrl
        })
      ).toThrow(/not allowed/);
    }
  });
});
