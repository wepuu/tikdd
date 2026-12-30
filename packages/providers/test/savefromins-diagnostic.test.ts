import { describe, expect, it } from "vitest";
import { SaveFromInsProvider, type ResolveInput } from "../src/index";

const input: ResolveInput = {
  taskId: "tsk_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  sourceUrl: "https://www.instagram.com/reel/Fixture/?utm_source=copy",
  canonicalUrl: "https://www.instagram.com/reel/Fixture/",
  platform: "instagram"
};

function response(body: string, status = 200, contentType = "application/json"): Response {
  return new Response(body, { status, headers: { "content-type": contentType } });
}

describe("SaveFromIns diagnostics", () => {
  it.each([
    [429, "Try later", "provider_rate_limited", true],
    ["error", "Service unavailable", "provider_unavailable", true],
    ["error", "Unable to generate download", "provider_unavailable", true],
    ["error", "Post unavailable", "content_not_found", false],
    ["error", "Private video", "content_private", false]
  ] as const)("classifies HTTP 200 business errors %s %s", async (status_code,message,failureCode,fallbackAllowed) => {
    const events: unknown[] = [];
    const provider = new SaveFromInsProvider({
      enabled:true, requestAuth:"fixtureauth123",diagnosticSink:event=>events.push(event),
      fetchImpl:async()=>response(JSON.stringify({success:false,status_code,message}))
    });
    await expect(provider.resolve(input)).rejects.toMatchObject({failureCode,fallbackAllowed});
    expect(events).toMatchObject([{httpStatus:200,providerOutcome:"failure",failureCode}]);
    expect(JSON.stringify(events)).not.toContain(message);
  });

  it("recognizes a bare numeric rate limit even without the success flag", async () => {
    const provider = new SaveFromInsProvider({
      enabled: true, requestAuth: "fixtureauth123",
      fetchImpl: async () => response(JSON.stringify({status_code: 429}))
    });
    await expect(provider.resolve(input)).rejects.toMatchObject({failureCode: "provider_rate_limited"});
  });

  it("emits a bounded success summary with resource counts", async () => {
    const events: unknown[] = [];
    const provider = new SaveFromInsProvider({
      enabled: true,
      requestAuth: "fixtureauth123",
      diagnosticSink: (event) => events.push(event),
      fetchImpl: async () => response(JSON.stringify({
        status: 1,
        status_code: "success",
        data: {
          title: "Private fixture title that must not be logged",
          duration: 10,
          resources: [{
            quality: "720P",
            format: "mp4",
            type: "video",
            download_mode: "direct",
            download_url: "https://scontent-iad3-1.cdninstagram.com/fixture/video.mp4"
          }]
        }
      }))
    });

    await provider.resolve(input);
    expect(provider.manifest.timeoutMs).toBe(40_000);
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      event: "savefromins_resolution_diagnostic",
      taskId: input.taskId,
      phase: "completed",
      outcome: "success",
      httpStatus: 200,
      contentType: "json",
      resourceCount: 1,
      validDirectMp4Count: 1,
      envelopeVariant: "observed-instagram-resources",
      providerOutcome: "success",
      resourcePath: "data.resources",
      rejectedMalformedCount: 0,
      rejectedNonVideoCount: 0,
      rejectedNonMp4Count: 0,
      rejectedNonDirectCount: 0,
      failureCode: null
    });
    expect(events[0]).toEqual(expect.objectContaining({
      timeToHeadersMs: expect.any(Number),
      bodyReadMs: expect.any(Number),
      durationMs: expect.any(Number)
    }));
    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain("cdninstagram.com");
    expect(serialized).not.toContain("fixtureauth123");
    expect(serialized).not.toContain("Private fixture title");
  });

  it("records status and response class without exposing response data", async () => {
    const events: unknown[] = [];
    const provider = new SaveFromInsProvider({
      enabled: true,
      requestAuth: "fixtureauth123",
      diagnosticSink: (event) => events.push(event),
      fetchImpl: async () => response("Too many requests; token=secret", 429, "text/plain")
    });

    await expect(provider.resolve(input)).rejects.toMatchObject({ failureCode: "provider_rate_limited" });
    expect(events[0]).toMatchObject({
      phase: "payload",
      outcome: "failure",
      httpStatus: 429,
      contentType: "text",
      resourceCount: null,
      validDirectMp4Count: 0,
      envelopeVariant: "unrecognized",
      providerOutcome: "unknown",
      resourcePath: "none",
      failureCode: "provider_rate_limited"
    });
    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain("Too many requests");
    expect(serialized).not.toContain("secret");
  });

  it("classifies an HTML response as invalid data without retrying it", async () => {
    const events: unknown[] = [];
    const provider = new SaveFromInsProvider({
      enabled: true,
      requestAuth: "fixtureauth123",
      diagnosticSink: (event) => events.push(event),
      fetchImpl: async () => response("<html>provider changed</html>", 200, "text/html")
    });

    await expect(provider.resolve(input)).rejects.toMatchObject({ failureCode: "invalid_result" });
    expect(events[0]).toMatchObject({
      httpStatus: 200,
      contentType: "html",
      envelopeVariant: "unrecognized",
      providerOutcome: "unknown",
      failureCode: "invalid_result"
    });
  });

  it("maps HTTP 408 to the bounded transient retry class", async () => {
    const events: unknown[] = [];
    const provider = new SaveFromInsProvider({
      enabled: true,
      requestAuth: "fixtureauth123",
      diagnosticSink: (event) => events.push(event),
      fetchImpl: async () => response("request timeout", 408, "text/plain")
    });

    await expect(provider.resolve(input)).rejects.toMatchObject({ failureCode: "provider_timeout" });
    expect(events[0]).toMatchObject({ httpStatus: 408, failureCode: "provider_timeout" });
  });

  it("classifies an aborted request as a timeout without changing the thrown error", async () => {
    const events: unknown[] = [];
    const controller = new AbortController();
    controller.abort();
    const provider = new SaveFromInsProvider({
      enabled: true,
      requestAuth: "fixtureauth123",
      diagnosticSink: (event) => events.push(event),
      fetchImpl: async () => {
        throw new DOMException("request aborted", "AbortError");
      }
    });

    await expect(provider.resolve({ ...input, signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
    expect(events[0]).toMatchObject({
      phase: "request",
      outcome: "failure",
      httpStatus: null,
      contentType: "missing",
      resourceCount: null,
      validDirectMp4Count: 0,
      envelopeVariant: "unrecognized",
      providerOutcome: "unknown",
      resourcePath: "none",
      failureCode: "provider_timeout"
    });
  });

  it("classifies an explicit unknown Provider failure without calling it a schema change", async () => {
    const events: unknown[] = [];
    const provider = new SaveFromInsProvider({
      enabled: true,
      requestAuth: "fixtureauth123",
      diagnosticSink: (event) => events.push(event),
      fetchImpl: async () => response(JSON.stringify({
        status: 0,
        status_code: "temporary_error",
        message: "Opaque upstream failure that must not be logged"
      }))
    });

    await expect(provider.resolve(input)).rejects.toMatchObject({
      failureCode: "provider_unavailable",
      retryable: true,
      fallbackAllowed: true
    });
    expect(events[0]).toMatchObject({
      phase: "payload",
      envelopeVariant: "provider-error",
      providerOutcome: "failure",
      resourcePath: "none",
      failureCode: "provider_unavailable"
    });
    expect(JSON.stringify(events)).not.toContain("Opaque upstream failure");
  });

  it("reports bounded resource rejection counts without exposing resource data", async () => {
    const events: unknown[] = [];
    const provider = new SaveFromInsProvider({
      enabled: true,
      requestAuth: "fixtureauth123",
      diagnosticSink: (event) => events.push(event),
      fetchImpl: async () => response(JSON.stringify({
        status: 1,
        data: {
          resources: [
            { quality: null, format: "mp4", type: "video", download_mode: "direct", download_url: "https://scontent-iad3-1.cdninstagram.com/fixture/video.mp4" },
            { quality: "Audio", format: "mp3", type: "audio", download_mode: "direct", download_url: "https://scontent-iad3-1.cdninstagram.com/fixture/audio.mp3" },
            { quality: "Preview", format: "webm", type: "video", download_mode: "direct", download_url: "https://scontent-iad3-1.cdninstagram.com/fixture/preview.webm" },
            { quality: "720P", format: "mp4", type: "video", download_mode: "proxy", download_url: "https://scontent-iad3-1.cdninstagram.com/fixture/proxy.mp4" },
            { type: "video" }
          ]
        }
      }))
    });

    const resolution = await provider.resolve(input);
    expect(resolution.result.formats[0]?.quality).toBe("Original");
    expect(events[0]).toMatchObject({
      envelopeVariant: "observed-instagram-resources",
      providerOutcome: "success",
      resourcePath: "data.resources",
      resourceCount: 5,
      validDirectMp4Count: 1,
      rejectedMalformedCount: 1,
      rejectedNonVideoCount: 1,
      rejectedNonMp4Count: 1,
      rejectedNonDirectCount: 1
    });
    const serialized = JSON.stringify(events);
    expect(serialized).not.toContain("cdninstagram.com");
    expect(serialized).not.toContain("video.mp4");
  });

  it("accepts the observed nested media resource path and reports it without payload data", async () => {
    const events: unknown[] = [];
    const provider = new SaveFromInsProvider({
      enabled: true,
      requestAuth: "fixtureauth123",
      diagnosticSink: (event) => events.push(event),
      fetchImpl: async () => response(JSON.stringify({
        status: 1,
        status_code: "success",
        data: {
          media: [{
            type: "video",
            resources: [{
              format: "mp4",
              type: "video",
              download_mode: "direct",
              download_url: "https://scontent-iad3-1.cdninstagram.com/fixture/nested.mp4"
            }]
          }]
        }
      }))
    });

    const resolution = await provider.resolve(input);
    expect(resolution.result.formats).toHaveLength(1);
    expect(events[0]).toMatchObject({
      envelopeVariant: "observed-instagram-resources",
      providerOutcome: "success",
      resourcePath: "data.media[].resources",
      resourceCount: 1,
      validDirectMp4Count: 1
    });
    expect(JSON.stringify(events)).not.toContain("nested.mp4");
  });

  it("prefers direct resources when the same response includes popup siblings", async () => {
    const events: unknown[] = [];
    const provider = new SaveFromInsProvider({
      enabled: true,
      requestAuth: "fixtureauth123",
      diagnosticSink: (event) => events.push(event),
      fetchImpl: async () => response(JSON.stringify({
        status: "success",
        data: {
          resources: [{
            format: "mp4",
            type: "video",
            download_mode: "direct",
            download_url: "https://scontent-iad3-1.cdninstagram.com/fixture/direct.mp4"
          }],
          media: [{
            resources: [{
              format: "mp4",
              download_mode: "popup",
              download_url: "https://scontent-iad3-1.cdninstagram.com/fixture/popup.mp4",
              resource_content: "opaque-popup-content"
            }]
          }]
        }
      }))
    });

    const resolution = await provider.resolve(input);
    expect(resolution.result.formats).toHaveLength(1);
    expect(resolution.result.formats[0]?.quality).toBe("Original");
    expect(events[0]).toMatchObject({
      resourceCount: 1,
      resourcePath: "data.resources",
      validDirectMp4Count: 1,
      rejectedMalformedCount: 0,
      rejectedNonDirectCount: 0
    });
  });
});
