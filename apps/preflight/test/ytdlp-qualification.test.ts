import { describe, expect, it, vi } from "vitest";
import type { ResolverProvider } from "@tikdd/providers";
import {
  YTDLP_QUALIFICATION_INTERVAL_MS,
  assertYtDlpQualificationPlatforms,
  assertYtDlpQualificationTrafficIsolation,
  parseYtDlpQualificationPlan,
  runYtDlpQualification
} from "../src/ytdlp-qualification";

const makeProvider = (): ResolverProvider => ({
  manifest: { id: "ytdlp-isolated", displayName: "yt-dlp", kind: "yt-dlp", enabled: true, regions: ["nl"], timeoutMs: 180_000, costWeight: 95, platforms: [] },
  resolve: vi.fn(async (input) => ({
    result: {
      schemaVersion: "1.0", source: { platform: input.platform, canonicalUrl: input.canonicalUrl },
      media: { id: "fixture", title: "fixture", author: null, thumbnailUrl: "https://i.ytimg.com/vi/fixture/hqdefault.jpg", durationSeconds: 10, isLive: false },
      formats: [{ id: "fmt_fixture", container: "mp4", mimeType: "video/mp4", quality: "360p", width: 640, height: 360,
        fps: null, bitrateKbps: null, estimatedBytes: null, videoCodec: "h264", audioCodec: "aac", hasVideo: true, hasAudio: true, mediaKind: "video" }],
      provenance: { provider: "ytdlp-isolated", kind: "yt-dlp", cacheHit: false, resolvedAt: new Date().toISOString() }, warnings: []
    },
    candidates: [{ formatId: "fmt_fixture", kind: "artifact", mode: "temporary-object", hostPolicyId: "ytdlp-youtube-artifact-v1",
      expiresAt: new Date(Date.now() + 60_000).toISOString(), artifact: { id: `yta_${"a".repeat(32)}`, sizeBytes: 1024,
        sha256: "b".repeat(64), mimeType: "video/mp4", filename: "TikDD-YouTube-fixture-360p.mp4" } }]
  }))
});

describe("yt-dlp qualification", () => {
  const streamableSample = { id: "first", url: "https://streamable.com/fixture" };
  it("isolates X status samples and disallows direct delivery", () => {
    const sample = {id:"post",url:"https://twitter.com/example/status/123456"};
    const plan = parseYtDlpQualificationPlan({capability:"artifact",samples:[sample]});
    expect(plan.samples[0]?.canonicalUrl).toBe("https://x.com/example/status/123456");
    expect(() => parseYtDlpQualificationPlan({capability:"artifact", samples:[
      sample, {id:"shared",url:"https://x.com/example/status/123456?share=fixture"}
    ]})).toThrow(/distinct/);
    expect(()=>parseYtDlpQualificationPlan({capability:"direct",samples:[sample]})).toThrow();
    expect(()=>parseYtDlpQualificationPlan({capability:"artifact",samples:[sample,streamableSample]})).toThrow();
  });
  it("qualifies only distinct Reels and stops after the first failure",async () => {
    const first={id:"one",url:"https://www.instagram.com/reel/fixture/?utm_source=test"};
    const next={id:"two",url:"https://www.instagram.com/reel/another/"};
    for (const capability of ["relay","direct"]) expect(() =>
      parseYtDlpQualificationPlan({capability,samples:[first]})).toThrow();
    expect(()=>parseYtDlpQualificationPlan({capability:"artifact",samples:[first,{id:"two",url:"https://instagram.com/reel/fixture/"}]})).toThrow();
    const plan=parseYtDlpQualificationPlan({capability:"artifact",samples:[first,next]});
    expect(plan.samples[0]?.canonicalUrl).toBe("https://www.instagram.com/reel/fixture/");
    const provider=makeProvider();
    vi.mocked(provider.resolve).mockRejectedValue(new Error("fixture"));
    const results=await runYtDlpQualification(plan,{apiUrl:"http://ytdlp-runner:9100/",hmacSecret:"s".repeat(32),
      sleep:async()=>{},providerFactory:()=>provider});
    expect(results).toMatchObject([{outcome:"failed"}]);
    expect(provider.resolve).toHaveBeenCalledTimes(1);
  });

  it.each(["direct", "relay"])("rejects %s for any plan containing Streamable", (capability) => {
    expect(() => parseYtDlpQualificationPlan({ capability, samples: [
      { id: "ordinary", url: "https://www.youtube.com/watch?v=fixture" }, streamableSample
    ] })).toThrow(/artifact/);
  });

  it("requires the exact declared set of platforms and distinct sample URLs", () => {
    const plan = parseYtDlpQualificationPlan({ capability: "artifact", samples: [
      streamableSample, { id: "second", url: "https://streamable.com/another" }
    ] });
    expect(() => assertYtDlpQualificationPlatforms(plan, "streamable")).not.toThrow();
    for (const declared of [undefined, "", "youtube", "streamable,", "streamable,streamable", "youtube,streamable"]) {
      expect(() => assertYtDlpQualificationPlatforms(plan, declared)).toThrow(/match sample/);
    }
    expect(() => assertYtDlpQualificationTrafficIsolation(plan, { verifiedCapabilities: "streamable:artifact" }))
      .toThrow(/active Worker/);
    expect(() => parseYtDlpQualificationPlan({ capability: "artifact", samples: [
      streamableSample, { ...streamableSample, id: "second" }
    ] })).toThrow(/distinct URLs/);
    const mixed = parseYtDlpQualificationPlan({ capability: "artifact", samples: [
      streamableSample, { id: "ordinary", url: "https://www.youtube.com/watch?v=fixture" }
    ] });
    expect(() => assertYtDlpQualificationPlatforms(mixed, "youtube,streamable")).not.toThrow();
    expect(() => assertYtDlpQualificationPlatforms(mixed, "youtube,youtube")).toThrow(/match sample/);
    expect(() => assertYtDlpQualificationPlatforms(mixed, "youtube")).toThrow(/match sample/);
  });

  it("matches the Runner YouTube admission interval", () => {
    expect(YTDLP_QUALIFICATION_INTERVAL_MS).toBe(15_000);
  });

  it("accepts at most two reviewed samples and rejects other platforms", () => {
    const plan = parseYtDlpQualificationPlan({ capability: "artifact", samples: [
      { id: "ordinary", url: "https://www.youtube.com/watch?v=fixture" },
      { id: "shorts", url: "https://www.youtube.com/shorts/fixture" }
    ] });
    expect(plan.samples).toHaveLength(2);
    const streamable = parseYtDlpQualificationPlan({ capability: "artifact", samples: [
      { id: "streamable", url: "https://streamable.com/a0vpwa" }
    ] });
    expect(streamable.samples[0]).toMatchObject({ platform: "streamable", canonicalUrl: "https://streamable.com/a0vpwa" });
    expect(() => parseYtDlpQualificationPlan({ capability: "artifact", samples: [
      { id: "bad", url: "https://www.dailymotion.com/video/fixture" }
    ] })).toThrow(/YouTube or Streamable/);
  });

  it("refuses to qualify an active YouTube capability", () => {
    const plan = parseYtDlpQualificationPlan({ capability: "direct", samples: [{ id: "ordinary", url: "https://www.youtube.com/watch?v=fixture" }] });
    expect(() => assertYtDlpQualificationTrafficIsolation(plan, { approvedPlatforms: "dailymotion,youtube" }))
      .toThrow(/active Worker/);
    expect(() => assertYtDlpQualificationTrafficIsolation(plan, { approvedPlatforms: "dailymotion", verifiedCapabilities: "youtube:artifact" }))
      .toThrow(/active Worker/);
    expect(() => assertYtDlpQualificationTrafficIsolation(plan, { approvedPlatforms: "dailymotion", verifiedCapabilities: "dailymotion:artifact" }))
      .not.toThrow();
  });

  it("runs samples sequentially and emits only sanitized resolution facts", async () => {
    const plan = parseYtDlpQualificationPlan({ capability: "artifact", samples: [
      { id: "ordinary", url: "https://www.youtube.com/watch?v=fixture" },
      { id: "shorts", url: "https://www.youtube.com/shorts/fixture" }
    ] });
    const sleeps: number[] = [];
    const results = await runYtDlpQualification(plan, {
      apiUrl: "http://ytdlp-runner:9100/", hmacSecret: "s".repeat(32),
      sleep: async (milliseconds) => { sleeps.push(milliseconds); }, providerFactory: () => makeProvider()
    });
    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({ outcome: "resolved", capability: "artifact", formatCount: 1,
      hostPolicyIds: ["ytdlp-youtube-artifact-v1"], deliveryModes: ["temporary-object"], thumbnailStatus: "accepted" });
    expect(sleeps).toEqual([YTDLP_QUALIFICATION_INTERVAL_MS]);
    const serialized = JSON.stringify(results);
    expect(serialized).not.toContain("youtube.com");
    expect(serialized).not.toContain("yta_");
    expect(serialized).not.toContain("hqdefault");
  });
});
