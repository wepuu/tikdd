import { describe, expect, it, vi } from "vitest";
import { StaticRolloutSource } from "@tikdd/rollout-control";
import { TikCDProvider, YtDlpIsolatedProvider } from "@tikdd/providers";
import type { CircuitSnapshot } from "@tikdd/routing-health";
import { parseProbeSamples, probeMode, probeOnce } from "../src/download-probes";

const url = "https://www.tiktok.com/@sample/video/123";
describe("bounded recovery probes", () => {
  it("rejects unreviewed, duplicate or noncanonical samples", () => {
    for (const input of [[url,url], [url+"?utm_source=test"], ["https://x.com.example.org/status/123"],
      ["https://www.instagram.com/reel/fixture/"], ["http://x.com/example/status/123"]]) {
      expect(()=>parseProbeSamples(JSON.stringify(input))).toThrow();
    }
  });
  it("does not interrupt cooldowns, leases or active healthy routes", () => {
    const now=Date.now();
    const snapshot = {state:"open",openUntil:new Date(now+1).toISOString()} as CircuitSnapshot;
    expect(probeMode(snapshot,now)).toBeNull();
    expect(probeMode(snapshot,now+2)).toBe("recovery");
    expect(probeMode({...snapshot,state:"half-open",probeLeaseExpiresAt:new Date(now+10).toISOString()},now+2)).toBeNull();
    expect(probeMode({...snapshot,state:"closed",sampleCount:1},now)).toBeNull();
    expect(probeMode(null,now)).toBe("idle");
  });
  it("reserves a separate opt-in slot for the YouTube backup", async () => {
    const provider = new YtDlpIsolatedProvider({ enabled: true, hmacSecret: "fixture-secret-that-is-long-enough-for-testing",
      approvedPlatforms: ["youtube"], deliveryVerifiedCapabilities: {youtube: "artifact"} });
    const resolve = vi.spyOn(provider, "resolve").mockRejectedValue(new Error("fixture"));
    const reserve = vi.fn().mockResolvedValue("OK");
    const options = {
      samples: parseProbeSamples('["https://www.youtube.com/watch?v=abcdefghijk"]'),
      deployment: "fixture", providers: [provider], store: {getSnapshot: async () => null},
      tasks: {recordRecoveryProbe: vi.fn()}, redis: {set: reserve},
      routing: {region: "nl", production: true, rolloutSource: new StaticRolloutSource(true), healthSource: {
        get: async () => ({state:"closed" as const,successRate:1,latencyP95Ms:1,insufficientData:false,
          openUntil:null,calculatedAt:new Date().toISOString(),accessFrictionRate:null}), acquireProbe:async()=>false}}
    };
    await probeOnce(options);
    expect(resolve).not.toHaveBeenCalled();
    await probeOnce({...options, youtubeBackup:true});
    expect(reserve).toHaveBeenCalledWith(expect.stringContaining(":youtube:backup:idle"),"1","EX",86400,"NX");
    expect(resolve).toHaveBeenCalledWith(expect.objectContaining({ deadlineAt: expect.any(Number) }));
  });
  it("obeys operator denial and the shared rate limit before any provider call",async()=>{
    const provider = new TikCDProvider({enabled:true});
    const resolve = vi.spyOn(provider,"resolve").mockRejectedValue(new Error("fixture"));
    const recordRecoveryProbe=vi.fn();
    const reserve = vi.fn().mockResolvedValueOnce("OK").mockResolvedValueOnce(null).mockResolvedValueOnce("OK");
    const options = {
      samples:parseProbeSamples(JSON.stringify([url])),deployment:"fixture",providers:[provider],
      store:{getSnapshot:async()=>null},tasks:{recordRecoveryProbe},redis:{set:reserve},
      routing:{region:"nl",production:true,rolloutSource:new StaticRolloutSource(false),healthSource:{
        get:async()=>({state:"closed" as const,successRate:1,latencyP95Ms:1,insufficientData:false,
          openUntil:null,calculatedAt:new Date().toISOString(),accessFrictionRate:null}),acquireProbe:async()=>false}}
    };
    await probeOnce({...options,busy:async()=>true});
    expect(reserve).not.toHaveBeenCalled();
    await probeOnce(options);
    options.routing.rolloutSource=new StaticRolloutSource(true);
    await probeOnce(options);
    expect(resolve).not.toHaveBeenCalled();
    await probeOnce(options);
    expect(resolve).toHaveBeenCalledOnce();
    expect(recordRecoveryProbe).toHaveBeenCalledOnce();
    expect(reserve).toHaveBeenCalledWith(expect.any(String),"1","EX",86400,"NX");
  });
});
