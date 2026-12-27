import { describe, expect, it } from "vitest";
import {
  resolveJobAttemptsForPlatform,
  shouldAutomaticallyRetryProviderFailure
} from "../src/retry-policy";

describe("provider automatic retry policy", () => {
  it("limits Instagram jobs to one execution", () => {
    expect(resolveJobAttemptsForPlatform("instagram")).toBe(1);
    expect(resolveJobAttemptsForPlatform("x")).toBe(3);
    expect(resolveJobAttemptsForPlatform("facebook")).toBe(1);
    expect(resolveJobAttemptsForPlatform("pinterest")).toBe(1);
    expect(resolveJobAttemptsForPlatform("xhamster")).toBe(1);
    expect(resolveJobAttemptsForPlatform("youtube")).toBe(1);
    expect(resolveJobAttemptsForPlatform("odnoklassniki")).toBe(1);
    expect(resolveJobAttemptsForPlatform("dailymotion")).toBe(1);
    expect(resolveJobAttemptsForPlatform("streamable")).toBe(1);
  });

  it("does not replay an isolated yt-dlp process", () => {
    expect(shouldAutomaticallyRetryProviderFailure({ platform: "dailymotion", providerId: "ytdlp-isolated", failureCode: "provider_timeout" })).toBe(false);
    expect(shouldAutomaticallyRetryProviderFailure({ platform: "streamable", providerId: "ytdlp-isolated", failureCode: "provider_timeout" })).toBe(false);
  });

  it("does not replay Vidomon OK.ru attempts", () => {
    expect(shouldAutomaticallyRetryProviderFailure({
      platform: "odnoklassniki",
      providerId: "vidomon",
      failureCode: "provider_timeout"
    })).toBe(false);
  });

  it.each(["provider_unavailable", "provider_timeout"] as const)(
    "does not automatically replay transient SaveFromIns failure %s",
    (failureCode) => {
      expect(shouldAutomaticallyRetryProviderFailure({
        platform: "instagram",
        providerId: "savefromins",
        failureCode
      })).toBe(false);
    }
  );

  it.each([
    "provider_rate_limited",
    "provider_challenge",
    "provider_schema_changed",
    "invalid_result",
    "content_not_found"
  ] as const)("does not automatically retry Instagram failure %s", (failureCode) => {
    expect(shouldAutomaticallyRetryProviderFailure({
      platform: "instagram",
      providerId: "savefromins",
      failureCode
    })).toBe(false);
  });

  it("leaves X and other providers on the existing retry policy", () => {
    expect(shouldAutomaticallyRetryProviderFailure({
      platform: "x",
      providerId: "ssstwitter",
      failureCode: "provider_schema_changed"
    })).toBe(true);
    expect(shouldAutomaticallyRetryProviderFailure({
      platform: "instagram",
      providerId: "other-provider",
      failureCode: "provider_schema_changed"
    })).toBe(true);
  });

  it("does not replay SaveFromIns even when a mismatched platform reaches the policy", () => {
    expect(shouldAutomaticallyRetryProviderFailure({
      platform: "x",
      providerId: "savefromins",
      failureCode: "provider_timeout"
    })).toBe(false);
  });

  it("does not replay LocoLoader after a bounded attempt", () => {
    expect(shouldAutomaticallyRetryProviderFailure({
      platform: "xhamster",
      providerId: "locoloader",
      failureCode: "provider_timeout"
    })).toBe(false);
  });

  it.each([
    "provider_unavailable",
    "provider_timeout",
    "provider_rate_limited",
    "provider_schema_changed",
    "invalid_result"
  ] as const)("does not replay GetXHamster after %s", (failureCode) => {
    expect(shouldAutomaticallyRetryProviderFailure({
      platform: "xhamster",
      providerId: "getxhamster",
      failureCode
    })).toBe(false);
  });

  it.each([
    "provider_unavailable",
    "provider_timeout",
    "provider_rate_limited",
    "provider_challenge",
    "provider_schema_changed",
    "invalid_result"
  ] as const)("does not replay FDown Isuru after %s", (failureCode) => {
    expect(shouldAutomaticallyRetryProviderFailure({
      platform: "facebook",
      providerId: "fdown-isuru",
      failureCode
    })).toBe(false);
  });

  it.each([
    "provider_unavailable",
    "provider_timeout",
    "provider_rate_limited",
    "provider_challenge",
    "provider_schema_changed",
    "invalid_result"
  ] as const)("does not replay SocialDownloader after %s", (failureCode) => {
    expect(shouldAutomaticallyRetryProviderFailure({
      platform: "facebook",
      providerId: "socialdownloader-space",
      failureCode
    })).toBe(false);
  });

  it.each([
    "provider_unavailable",
    "provider_timeout",
    "provider_rate_limited",
    "provider_challenge",
    "provider_schema_changed",
    "invalid_result"
  ] as const)("does not replay Pinterest Video Downloader after %s", (failureCode) => {
    expect(shouldAutomaticallyRetryProviderFailure({
      platform: "pinterest",
      providerId: "pinterest-videodownloader",
      failureCode
    })).toBe(false);
  });

  it.each([
    "provider_unavailable",
    "provider_timeout",
    "provider_rate_limited",
    "provider_challenge",
    "provider_schema_changed",
    "invalid_result"
  ] as const)("does not replay VidDown after %s", (failureCode) => {
    expect(shouldAutomaticallyRetryProviderFailure({
      platform: "vimeo",
      providerId: "viddown-net",
      failureCode
    })).toBe(false);
  });

  it.each([
    "provider_unavailable",
    "provider_timeout",
    "provider_rate_limited",
    "provider_challenge",
    "provider_schema_changed",
    "invalid_result"
  ] as const)("does not replay SnapYT after %s", (failureCode) => {
    expect(shouldAutomaticallyRetryProviderFailure({
      platform: "youtube",
      providerId: "snapyt-app",
      failureCode
    })).toBe(false);
  });

  it.each([
    "provider_unavailable",
    "provider_timeout",
    "provider_rate_limited",
    "provider_challenge",
    "provider_schema_changed",
    "invalid_result"
  ] as const)("does not replay NoAdsDL after %s", (failureCode) => {
    expect(shouldAutomaticallyRetryProviderFailure({
      platform: "youtube",
      providerId: "noadsdl",
      failureCode
    })).toBe(false);
  });

  it.each([
    "provider_unavailable",
    "provider_timeout",
    "provider_rate_limited",
    "provider_challenge",
    "provider_schema_changed",
    "invalid_result"
  ] as const)("does not replay self-hosted Cobalt after %s", (failureCode) => {
    expect(shouldAutomaticallyRetryProviderFailure({
      platform: "x",
      providerId: "cobalt-selfhosted",
      failureCode
    })).toBe(false);
  });
});
