import { describe, expect, it } from "vitest";
import { loadYtDlpActivationConfiguration } from "../src/ytdlp-activation";
describe("yt-dlp activation", () => {
  it.each(["instagram:direct","instagram:relay","x:direct","x:relay"])("rejects %s",capability => {
    expect(()=>loadYtDlpActivationConfiguration({YTDLP_APPROVED_PLATFORMS:"instagram",
      YTDLP_DELIVERY_VERIFIED_CAPABILITIES:capability})).toThrow(/YTDLP_DELIVERY_VERIFIED_CAPABILITIES/);
  });
  it("defaults closed", () => expect(loadYtDlpActivationConfiguration({})).toMatchObject({ enabled: false, approvedPlatforms: [] }));
  it.each(["streamable:direct", "streamable:relay", "streamable:artifact:", "streamable:artifact,streamable:artifact"])(
    "rejects an invalid Streamable capability %s", (capabilities) => {
      expect(() => loadYtDlpActivationConfiguration({
        YTDLP_APPROVED_PLATFORMS: "streamable",
        YTDLP_DELIVERY_VERIFIED_CAPABILITIES: capabilities
      })).toThrow(/YTDLP_DELIVERY_VERIFIED_CAPABILITIES/);
    });
  it("requires both approvals and an explicit delivery capability", () => {
    expect(() => loadYtDlpActivationConfiguration({ ENABLE_YTDLP_PROVIDER: "true" })).toThrow(/gates/);
    expect(loadYtDlpActivationConfiguration({ ENABLE_YTDLP_PROVIDER: "true", YTDLP_RUNTIME_APPROVED: "true", YTDLP_DELIVERY_AUDIT_APPROVED: "true",
      YTDLP_APPROVED_PLATFORMS: "dailymotion", YTDLP_DELIVERY_VERIFIED_CAPABILITIES: "dailymotion:relay" }))
      .toMatchObject({ deliveryVerifiedCapabilities: { dailymotion: "relay" } });
    expect(loadYtDlpActivationConfiguration({ ENABLE_YTDLP_PROVIDER: "true", YTDLP_RUNTIME_APPROVED: "true", YTDLP_DELIVERY_AUDIT_APPROVED: "true",
      YTDLP_APPROVED_PLATFORMS: "dailymotion", YTDLP_DELIVERY_VERIFIED_CAPABILITIES: "dailymotion:artifact" }))
      .toMatchObject({ deliveryVerifiedCapabilities: { dailymotion: "artifact" } });
    expect(loadYtDlpActivationConfiguration({ ENABLE_YTDLP_PROVIDER: "true", YTDLP_RUNTIME_APPROVED: "true", YTDLP_DELIVERY_AUDIT_APPROVED: "true",
      YTDLP_APPROVED_PLATFORMS: "dailymotion,youtube", YTDLP_DELIVERY_VERIFIED_CAPABILITIES: "dailymotion:artifact,youtube:artifact" }))
      .toMatchObject({ approvedPlatforms: ["dailymotion", "youtube"], deliveryVerifiedCapabilities: { dailymotion: "artifact", youtube: "artifact" } });
    expect(loadYtDlpActivationConfiguration({ ENABLE_YTDLP_PROVIDER: "true", YTDLP_RUNTIME_APPROVED: "true", YTDLP_DELIVERY_AUDIT_APPROVED: "true",
      YTDLP_APPROVED_PLATFORMS: "streamable", YTDLP_DELIVERY_VERIFIED_CAPABILITIES: "streamable:artifact" }))
      .toMatchObject({ approvedPlatforms: ["streamable"], deliveryVerifiedCapabilities: { streamable: "artifact" } });
  });
});
