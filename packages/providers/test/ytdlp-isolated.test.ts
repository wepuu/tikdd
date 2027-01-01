import { StaticRolloutSource } from "@tikdd/rollout-control";
import { describe, expect, it, vi } from "vitest";
import { NoAdsDLProvider, ProviderError, ProviderRouter, YtDlpIsolatedProvider } from "../src/index";

const secret = "provider-runner-secret-that-is-long-enough";
const input = { taskId: "tsk_0123456789abcdef0123456789abcdef", sourceUrl: "https://www.dailymotion.com/video/x123",
  canonicalUrl: "https://www.dailymotion.com/video/x123", platform: "dailymotion" as const };
const streamableInput = { ...input, platform: "streamable" as const,
  sourceUrl: "https://streamable.com/sample", canonicalUrl: "https://streamable.com/sample" };
const streamablePayload = { platform: "streamable", sourceId: "sample", title: "Example", author: null,
  thumbnailUrl: "https://cdn-cf-east.streamable.com/media/sample.jpg", durationSeconds: 33, isLive: false, extractor: "Streamable",
  artifact: { id: `yta_${"e".repeat(32)}`, container: "mp4", mimeType: "video/mp4", quality: "360p",
    width: 640, height: 360, sizeBytes: 1024, sha256: "f".repeat(64),
    expiresAt: new Date(Date.now() + 600_000).toISOString() } };
const payload = { platform: "dailymotion", sourceId: "x123", title: "Example", author: null, thumbnailUrl: null,
  durationSeconds: 30, isLive: false, extractor: "Dailymotion", formats: [{ sourceFormatId: "http-720", container: "mp4",
    protocol: "https", quality: "720p", width: 1280, height: 720, fps: 30, bitrateKbps: 800, estimatedBytes: 1000,
    videoCodec: "h264", audioCodec: "aac", hasVideo: true, hasAudio: true,
    targetUrl: "https://vod-progressive.akamaized.net/example.mp4", headers: { Referer: "https://www.dailymotion.com/" } }] };

describe("YtDlpIsolatedProvider", () => {
  it("requires a rollout and a canonical X status before preparing an artifact", async () => {
    const url = "https://x.com/example/status/123456";
    const post = { ...input, platform: "x" as const, sourceUrl: url, canonicalUrl: url };
    const fetchImpl = vi.fn(async (_url: unknown, init?: RequestInit) => {
      expect(JSON.parse(String(init?.body))).toMatchObject({url, platform:"x", deadlineMs:35000, maximumHeight:720});
      return Response.json({...streamablePayload, platform:"x", extractor:"Twitter", thumbnailUrl:null});
    });
    const provider = new YtDlpIsolatedProvider({enabled:true, hmacSecret:secret, approvedPlatforms:["x"],
      deliveryVerifiedCapabilities:{x:"artifact"}, fetchImpl});
    for (const canonicalUrl of ["https://x.com.evil.test/example/status/123","https://x.com@evil.test/example/status/123",
      "https://x.com/example", "https://x.com/example/status/123/photo/1"]) {
      await expect(provider.resolve({...post,canonicalUrl})).rejects.toMatchObject({failureCode:"unsupported_url",retryable:false});
    }
    const options = {production:true, region:"nl"};
    await expect(new ProviderRouter([provider],options).resolve(post)).rejects.toMatchObject({attempts:[]});
    const {resolution,attempts} = await new ProviderRouter([provider], {...options,rolloutSource:new StaticRolloutSource(true)}).resolve(post);
    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(attempts).toMatchObject([{platform:"x",status:"succeeded"}]);
    expect(resolution.candidates).toMatchObject([{hostPolicyId:"ytdlp-x-artifact-v1",mode:"temporary-object"}]);
    expect(JSON.stringify(resolution.result)).not.toMatch(/yta_|twimg/);
  });
  const reel = {...input, platform:"instagram" as const, sourceUrl:"https://www.instagram.com/reel/fixture/?utm_source=test",
    canonicalUrl:"https://www.instagram.com/reel/fixture/"};
  const reelFixture = {...streamablePayload, platform:"instagram", extractor:"Instagram", thumbnailUrl:null,
    artifact:{...streamablePayload.artifact,quality:"1080p",width:1080,height:1920}};
  it("gates a single Reel artifact and withholds upstream fields", async () => {
    const fetchImpl = vi.fn(async (_url: unknown,init?:RequestInit) => {
      expect(JSON.parse(String(init?.body))).toMatchObject({platform:"instagram",url:reel.canonicalUrl,maximumHeight:1920,deadlineMs:35000});
      return Response.json(reelFixture);
    });
    const provider = new YtDlpIsolatedProvider({enabled:true,hmacSecret:secret,approvedPlatforms:["instagram"],
      deliveryVerifiedCapabilities:{instagram:"artifact"},fetchImpl});
    const options = {production:true,region:"nl"};
    await expect(new ProviderRouter([provider],options).resolve(reel)).rejects.toMatchObject({attempts:[]});
    const {resolution,attempts} = await new ProviderRouter([provider],{...options,rolloutSource:new StaticRolloutSource(true)}).resolve(reel);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(attempts).toMatchObject([{providerId:"ytdlp-isolated",status:"succeeded",platform:"instagram"}]);
    expect(resolution.candidates).toMatchObject([{hostPolicyId:"ytdlp-instagram-artifact-v1",mode:"temporary-object",
      artifact:{filename:"TikDD-Instagram-sample-1080p.mp4"}}]);
    expect(JSON.stringify(resolution.result)).not.toMatch(/yta_|utm_source|cdninstagram/);
  });
  it.each(["https://instagram.com.evil.test/reel/fixture/","https://instagram.com@evil.test/reel/fixture/",
    "https://www.instagram.com/stories/fixture/","https://www.instagram.com/p/fixture/","http://instagram.com/reel/fixture/"])(
    "refuses unreviewed Reel URL %s before any Runner request",async canonicalUrl => {
      const fetchImpl=vi.fn();
      const provider=new YtDlpIsolatedProvider({enabled:true,hmacSecret:secret,approvedPlatforms:["instagram"],
        deliveryVerifiedCapabilities:{instagram:"artifact"},fetchImpl});
      await expect(provider.resolve({...reel,canonicalUrl})).rejects.toMatchObject({failureCode:"unsupported_url",retryable:false,fallbackAllowed:false});
      expect(fetchImpl).not.toHaveBeenCalled();
    });
  it("rejects a Reel response from a generic extractor",async () => {
    const provider=new YtDlpIsolatedProvider({enabled:true,hmacSecret:secret,approvedPlatforms:["instagram"],
      deliveryVerifiedCapabilities:{instagram:"artifact"},fetchImpl:async()=>Response.json({...reelFixture,extractor:"Generic"})});
    await expect(provider.resolve(reel)).rejects.toMatchObject({failureCode:"provider_schema_changed",retryable:false});
  });

  it("stays routing-ineligible until a delivery capability is explicitly approved", () => {
    const provider = new YtDlpIsolatedProvider({ approvedPlatforms: ["dailymotion"] });
    expect(provider.manifest.platforms.find(({ platform }) => platform === "dailymotion")?.deliveryModes).toEqual([]);
  });
  it("creates a bounded relay candidate without exposing its target in the result", async () => {
    const provider = new YtDlpIsolatedProvider({ enabled: true, hmacSecret: secret, approvedPlatforms: ["dailymotion"],
      deliveryVerifiedCapabilities: { dailymotion: "relay" }, fetchImpl: async (_url, init) => {
        expect(new Headers(init?.headers).get("x-tikdd-signature")).toMatch(/^[A-Za-z0-9_-]{43}$/);
        return new Response(JSON.stringify(payload), { status: 200, headers: { "content-type": "application/json" } });
      } });
    const resolved = await provider.resolve(input);
    expect(resolved.result.formats).toHaveLength(1);
    expect(JSON.stringify(resolved.result)).not.toContain("akamaized");
    expect(resolved.candidates[0]).toMatchObject({ mode: "proxy", hostPolicyId: "ytdlp-dailymotion-relay-v1" });
  });
  it("does not normalize separated audio and video into a progressive download", async () => {
    const separated = { ...payload, formats: payload.formats.map((format) => ({ ...format, hasAudio: false, audioCodec: null })) };
    const provider = new YtDlpIsolatedProvider({ enabled: true, hmacSecret: secret, approvedPlatforms: ["dailymotion"],
      deliveryVerifiedCapabilities: { dailymotion: "direct" }, fetchImpl: async () => new Response(JSON.stringify(separated), { status: 200 }) });
    await expect(provider.resolve(input)).rejects.toMatchObject({ failureCode: "invalid_result" });
  });
  it("normalizes one prepared artifact without exposing its id or server path publicly", async () => {
    const provider = new YtDlpIsolatedProvider({ enabled: true, hmacSecret: secret, approvedPlatforms: ["dailymotion"],
      deliveryVerifiedCapabilities: { dailymotion: "artifact" }, fetchImpl: async (url, init) => {
        expect(url.toString()).toContain("/internal/v1/artifacts");
        expect(JSON.parse(String(init?.body))).toMatchObject({ maximumHeight: 720, deadlineMs: 175_000 });
        return new Response(JSON.stringify({ platform: "dailymotion", sourceId: "x123", title: "Example", author: null,
          thumbnailUrl: "https://s1.dmcdn.net/v/fixture/x720.jpg", durationSeconds: 30, isLive: false, extractor: "Dailymotion",
          artifact: { id: `yta_${"a".repeat(32)}`, container: "mp4", mimeType: "video/mp4", quality: "720p",
            width: 1280, height: 720, sizeBytes: 1024, sha256: "b".repeat(64),
            expiresAt: new Date(Date.now() + 600_000).toISOString() } }), { status: 200 });
      } });
    const resolved = await provider.resolve(input);
    expect(resolved.result.media.thumbnailUrl).toBe("https://s1.dmcdn.net/v/fixture/x720.jpg");
    expect(resolved.candidates[0]).toMatchObject({ kind: "artifact", mode: "temporary-object",
      hostPolicyId: "ytdlp-dailymotion-artifact-v1",
      artifact: { filename: "TikDD-Dailymotion-x123-720p.mp4" } });
    expect(JSON.stringify(resolved.result)).not.toContain("yta_");
    expect(provider.manifest.timeoutMs).toBe(180_000);
  });

  it("uses only the remaining YouTube budget and refuses insufficient time",async()=>{
    const fetchImpl = vi.fn(async (_url:unknown, options?:RequestInit)=>{
      expect(JSON.parse(String(options?.body)).deadlineMs).toBeLessThanOrEqual(70_000);
      return new Response("",{status:503});
    });
    const provider = new YtDlpIsolatedProvider({enabled:true,hmacSecret:secret,approvedPlatforms:["youtube"],
      deliveryVerifiedCapabilities:{youtube:"artifact"},fetchImpl});
    const video = {...input,platform:"youtube",sourceUrl:"https://www.youtube.com/watch?v=fixture",
      canonicalUrl:"https://www.youtube.com/watch?v=fixture"};
    await expect(provider.resolve({...video,deadlineAt:Date.now()+29_000})).rejects.toMatchObject({failureCode:"provider_timeout"});
    expect(fetchImpl).not.toHaveBeenCalled();
    await expect(provider.resolve({...video,deadlineAt:Date.now()+70_000})).rejects.toMatchObject({failureCode:"provider_unavailable"});
    expect(fetchImpl).toHaveBeenCalledOnce();
    expect(JSON.parse(String(fetchImpl.mock.calls[0]?.[1]?.body)).deadlineMs).toBeLessThanOrEqual(70_000);
  });
  it("uses the platform label for a YouTube artifact candidate", async () => {
    const provider = new YtDlpIsolatedProvider({ enabled: true, hmacSecret: secret, approvedPlatforms: ["youtube"],
      deliveryVerifiedCapabilities: { youtube: "artifact" }, fetchImpl: async () => new Response(JSON.stringify({
        platform: "youtube", sourceId: "short-fixture", title: "Example", author: null,
        thumbnailUrl: "https://i.ytimg.com/vi/fixture/hqdefault.jpg", durationSeconds: 30, isLive: false, extractor: "Youtube",
        artifact: { id: `yta_${"c".repeat(32)}`, container: "mp4", mimeType: "video/mp4", quality: "360p",
          width: 640, height: 360, sizeBytes: 1024, sha256: "d".repeat(64),
          expiresAt: new Date(Date.now() + 600_000).toISOString() }
      }), { status: 200 }) });
    const resolved = await provider.resolve({ ...input, platform: "youtube",
      sourceUrl: "https://www.youtube.com/watch?v=fixture", canonicalUrl: "https://www.youtube.com/watch?v=fixture" });
    expect(resolved.candidates[0]).toMatchObject({ hostPolicyId: "ytdlp-youtube-artifact-v1",
      artifact: { filename: "TikDD-YouTube-short-fixture-360p.mp4" } });
    expect(resolved.result.media.thumbnailUrl).toBe("https://i.ytimg.com/vi/fixture/hqdefault.jpg");
    const primary = new NoAdsDLProvider({ enabled: true, deliveryVerified: true });
    vi.spyOn(primary, "resolve").mockRejectedValue(new ProviderError("fixture", "provider_rate_limited", true, true));
    const onFallback = vi.fn();
    const router = new ProviderRouter([primary, provider], {
      production: true, region: "nl", maxAttempts: 2, rolloutSource: new StaticRolloutSource(true)
    });
    const url = "https://www.youtube.com/watch?v=fixture";
    const { attempts } = await router.resolve({ ...input, platform: "youtube", sourceUrl: url,
      canonicalUrl: url, deadlineAt: Date.now() + 70_000, onFallback });
    expect(attempts).toMatchObject([
      { providerId: "noadsdl", failureCode: "provider_rate_limited" },
      { providerId: "ytdlp-isolated", status: "succeeded" }
    ]);
    expect(onFallback).toHaveBeenCalledOnce();
  });

  it.each(["direct", "relay"] as const)("never offers Streamable %s or contacts the Runner", async (capability) => {
    const fetchImpl = vi.fn();
    const provider = new YtDlpIsolatedProvider({ enabled: true, hmacSecret: secret, approvedPlatforms: ["streamable"],
      deliveryVerifiedCapabilities: { streamable: capability }, fetchImpl });
    expect(provider.manifest.platforms.find(({ platform }) => platform === "streamable")?.deliveryModes).toEqual([]);
    await expect(provider.resolve(streamableInput)).rejects.toMatchObject({ failureCode: "unsupported_url", retryable: false });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("keeps a verified capability out of the route until its platform is approved", () => {
    const provider = new YtDlpIsolatedProvider({ enabled: true, approvedPlatforms: ["youtube", "dailymotion"],
      deliveryVerifiedCapabilities: { youtube: "artifact", dailymotion: "artifact", streamable: "artifact" } });
    expect(provider.manifest.platforms.find(({ platform }) => platform === "streamable")?.deliveryModes).toEqual([]);
  });

  it("routes exactly one Streamable artifact only after rollout and keeps the public result sanitized", async () => {
    const fetchImpl = vi.fn(async () => Response.json(streamablePayload));
    const provider = new YtDlpIsolatedProvider({ enabled: true, hmacSecret: secret, approvedPlatforms: ["streamable"],
      deliveryVerifiedCapabilities: { streamable: "artifact" }, fetchImpl });
    const options = { production: true, region: "nl" };
    const closed = new ProviderRouter([provider], options);
    await expect(closed.resolve(streamableInput)).rejects.toMatchObject({ attempts: [] });
    expect(fetchImpl).not.toHaveBeenCalled();
    const router = new ProviderRouter([provider], { ...options, rolloutSource: new StaticRolloutSource(true) });
    const { resolution, attempts } = await router.resolve(streamableInput);
    expect(fetchImpl).toHaveBeenCalledExactlyOnceWith(new URL("http://ytdlp-runner:9100/internal/v1/artifacts"), expect.anything());
    expect(attempts).toMatchObject([{ providerId: "ytdlp-isolated", priority: 250, status: "succeeded", platform: "streamable" }]);
    expect(resolution.result.media.thumbnailUrl).toBe(streamablePayload.thumbnailUrl);
    expect(resolution.result.formats).toMatchObject([{ hasVideo: true, hasAudio: true }]);
    expect(JSON.stringify(resolution.result)).not.toMatch(/yta_|targetUrl|downloadUrl/);
    expect(resolution.candidates).toMatchObject([{ hostPolicyId: "ytdlp-streamable-artifact-v1",
      kind: "artifact", mode: "temporary-object", artifact: { filename: "TikDD-Streamable-sample-360p.mp4" } }]);
  });

  it("refuses to relabel an artifact from another platform", async () => {
    const provider = new YtDlpIsolatedProvider({ enabled: true, hmacSecret: secret, approvedPlatforms: ["streamable"],
      deliveryVerifiedCapabilities: { streamable: "artifact" },
      fetchImpl: async () => Response.json({ ...streamablePayload, platform: "youtube" }) });
    await expect(provider.resolve(streamableInput)).rejects.toMatchObject({ failureCode: "provider_schema_changed", retryable: false });
  });

  it("refuses to relabel a progressive response from another platform", async () => {
    const provider = new YtDlpIsolatedProvider({ enabled: true, hmacSecret: secret, approvedPlatforms: ["dailymotion"],
      deliveryVerifiedCapabilities: { dailymotion: "direct" },
      fetchImpl: async () => Response.json({ ...payload, platform: "youtube" }) });
    await expect(provider.resolve(input)).rejects.toMatchObject({ failureCode: "provider_schema_changed", retryable: false });
  });

  it("rejects silent Streamable sources without replaying the job", async () => {
    const fetchImpl = vi.fn(async () => Response.json({ error: { code: "no_media" } }, { status: 422 }));
    const provider = new YtDlpIsolatedProvider({ enabled: true, hmacSecret: secret, approvedPlatforms: ["streamable"],
      deliveryVerifiedCapabilities: { streamable: "artifact" }, fetchImpl });
    await expect(provider.resolve(streamableInput)).rejects.toMatchObject({
      failureCode: "invalid_result", retryable: false, fallbackAllowed: true
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("preserves sanitized Runner rate-limit and challenge semantics", async () => {
    const rateLimited = new YtDlpIsolatedProvider({ enabled: true, hmacSecret: secret,
      approvedPlatforms: ["dailymotion"], deliveryVerifiedCapabilities: { dailymotion: "direct" },
      fetchImpl: async () => new Response(JSON.stringify({ error: { code: "rate_limited" } }), { status: 429 }) });
    await expect(rateLimited.resolve(input)).rejects.toMatchObject({ failureCode: "provider_rate_limited", retryable: true });

    const challenged = new YtDlpIsolatedProvider({ enabled: true, hmacSecret: secret,
      approvedPlatforms: ["dailymotion"], deliveryVerifiedCapabilities: { dailymotion: "direct" },
      fetchImpl: async () => new Response(JSON.stringify({ error: { code: "po_token_required" } }), { status: 422 }) });
    await expect(challenged.resolve(input)).rejects.toMatchObject({ failureCode: "provider_challenge", fallbackAllowed: true });
  });
});

it("routes only canonical OK.ru pages to artifact delivery", async () => {
  const platform = "odnoklassniki" as const;
  const url = "https://ok.ru/video/12345";
  const sample = {...input, platform, sourceUrl:url, canonicalUrl:url};
  const fetchImpl = vi.fn(async () => new Response(JSON.stringify({
    ...streamablePayload, platform, extractor:"Odnoklassniki", thumbnailUrl:null
  })));
  const provider = new YtDlpIsolatedProvider({enabled:true,hmacSecret:secret,approvedPlatforms:[platform],
    deliveryVerifiedCapabilities:{odnoklassniki:"artifact"},fetchImpl});
  for (const canonicalUrl of ["https://ok.ru.evil.test/video/123", "https://ok.ru/profile/12",url+"?redirect=x"]) {
    await expect(provider.resolve({...sample,canonicalUrl})).rejects.toMatchObject({failureCode:"unsupported_url"});
  }
  expect(fetchImpl).not.toHaveBeenCalled();
  const router = new ProviderRouter([provider],{production:true,region:"nl",rolloutSource:new StaticRolloutSource(true)});
  const {resolution}=await router.resolve(sample);
  expect(resolution.candidates[0]).toMatchObject({mode:"temporary-object",hostPolicyId:"ytdlp-odnoklassniki-artifact-v1"});
  expect(JSON.stringify(resolution.result)).not.toMatch(/yta_|okcdn/);
});
