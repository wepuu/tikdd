import { describe, expect, it, vi } from "vitest";
import {
  aggregateBetaHealth,
  BETA_TASK_STATUS_QUERY,
  BetaOperabilityRepository,
  normalizeTaskStatus
} from "../src/beta-operability";

const window = {
  from: "2026-09-09T00:00:00.000Z",
  to: "2026-09-10T00:00:00.000Z",
  hours: 24
};

describe("beta operability aggregation", () => {
  it("does not drop platforms beyond the previous 32-entry cutoff", () => {
    const platforms = Array.from({length:45},(_,index)=>`example-${index}`);
    const report = aggregateBetaHealth({taskStatuses:[],taskFailures:[],attempts:[],deliveries:[]},window,platforms);
    expect(report.platforms).toEqual(platforms);
    expect(report.byPlatform).toHaveProperty("example-44");
  });

  it("groups the effective task status in a CTE so PostgreSQL accepts cleanup precedence", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [] });
    const repository = new BetaOperabilityRepository({ query } as never);

    await repository.report({ hours: 24, now: new Date("2026-09-10T00:00:00.000Z") });

    expect(BETA_TASK_STATUS_QUERY).toContain("WITH effective_tasks AS");
    expect(BETA_TASK_STATUS_QUERY).toContain("GROUP BY platform, effective_status");
    expect(BETA_TASK_STATUS_QUERY).not.toContain("GROUP BY platform, status");
    expect(query).toHaveBeenCalledWith(BETA_TASK_STATUS_QUERY, expect.any(Array));
  });

  it("preserves a terminal result or error after cleanup marks the task expired", () => {
    expect(normalizeTaskStatus("expired", true, false)).toBe("succeeded");
    expect(normalizeTaskStatus("expired", false, true)).toBe("failed");
    expect(normalizeTaskStatus("expired", false, false)).toBe("expired");
    expect(normalizeTaskStatus("resolving", false, false)).toBe("resolving");
  });

  it("returns platform and total aggregates without identifiers or provider details", () => {
    const report = aggregateBetaHealth({
      taskStatuses: [
        { platform: "x", status: "succeeded", count: 2, latestAt: "2026-09-09T12:00:00.000Z" },
        { platform: "instagram", status: "failed", count: 1, latestAt: "2026-09-09T12:01:00.000Z" },
        { platform: "instagram", status: "resolving", count: 1, latestAt: "2026-09-09T12:02:00.000Z" }
      ],
      taskFailures: [{ platform: "instagram", failureCode: "provider_timeout", count: 1 }],
      attempts: [
        { platform: "x", status: "succeeded", failureCode: null, count: 2, latestAt: "2026-09-09T12:00:00.000Z" },
        { platform: "instagram", status: "failed", failureCode: "provider_timeout", count: 1, latestAt: "2026-09-09T12:01:00.000Z" }
      ],
      deliveries: [
        { platform: "x", stage: "ticket_creation", resultClass: "succeeded", count: 2, latestAt: "2026-09-09T12:02:00.000Z" },
        { platform: "x", stage: "redirect_validation", resultClass: "passed", count: 2, latestAt: "2026-09-09T12:03:00.000Z" },
        { platform: "x", stage: "browser_handoff", resultClass: "redirect_issued", count: 2, latestAt: "2026-09-09T12:03:00.000Z" },
        { platform: "instagram", stage: "redirect_validation", resultClass: "host_rejected", count: 1, latestAt: "2026-09-09T12:04:00.000Z" }
      ]
    }, window, ["x", "instagram"], "2026-09-10T00:00:00.000Z");

    expect(report.totals.tasks).toMatchObject({ total: 4, succeeded: 2, failed: 1, active: 1 });
    expect(report.totals.attempts).toMatchObject({ total: 3, succeeded: 2, failed: 1, successRate: 0.6667 });
    expect(report.totals.deliveries).toMatchObject({ total: 3, succeeded: 2, failed: 1, successRate: 0.6667, ticketCount: 2, handoffCount: 2 });
    expect(report.byPlatform.instagram.tasks.failureCounts).toEqual({ provider_timeout: 1 });
    expect(report.byPlatform.x.latestEventAt).toBe("2026-09-09T12:03:00.000Z");
    expect(report.byPlatform.instagram.latestEventAt).toBe("2026-09-09T12:04:00.000Z");
    expect(report.latestEventAt).toBe("2026-09-09T12:04:00.000Z");

    const serialized = JSON.stringify(report);
    expect(serialized).not.toContain("taskId");
    expect(serialized).not.toContain("providerId");
    expect(serialized).not.toContain("canonicalUrl");
  });

  it("normalizes invalid counts and ignores unselected platforms", () => {
    const report = aggregateBetaHealth({
      taskStatuses: [
        { platform: "x", status: "failed", count: -4, latestAt: null },
        { platform: "tiktok", status: "succeeded", count: 10, latestAt: "2026-09-09T01:00:00.000Z" }
      ],
      taskFailures: [],
      attempts: [],
      deliveries: []
    }, window, ["x"]);

    expect(report.platforms).toEqual(["x"]);
    expect(report.totals.tasks.total).toBe(0);
    expect(report.byPlatform.x.tasks.total).toBe(0);
    expect(report.byPlatform.x.latestEventAt).toBeNull();
    expect(report.latestEventAt).toBeNull();
  });

  it("includes TikTok in the selected Beta platform report", () => {
    const report = aggregateBetaHealth({
      taskStatuses: [{ platform: "tiktok", status: "succeeded", count: 3, latestAt: "2026-09-09T03:00:00.000Z" }],
      taskFailures: [], attempts: [], deliveries: []
    }, window, ["x", "instagram", "tiktok"]);

    expect(report.platforms).toEqual(["x", "instagram", "tiktok"]);
    expect(report.byPlatform.tiktok.tasks).toMatchObject({ total: 3, succeeded: 3 });
    expect(report.byPlatform.tiktok.latestEventAt).toBe("2026-09-09T03:00:00.000Z");
  });

  it("includes Facebook without changing the other platform buckets", () => {
    const report = aggregateBetaHealth({
      taskStatuses: [{ platform: "facebook", status: "succeeded", count: 4, latestAt: "2026-09-17T03:00:00.000Z" }],
      taskFailures: [], attempts: [], deliveries: []
    }, window, ["x", "instagram", "tiktok", "facebook"]);

    expect(report.platforms).toEqual(["x", "instagram", "tiktok", "facebook"]);
    expect(report.byPlatform.facebook.tasks).toMatchObject({ total: 4, succeeded: 4 });
  });

  it("accepts catalog slugs without turning the report into a closed platform enum", () => {
    const report = aggregateBetaHealth({
      taskStatuses: [
        { platform: "pinterest", status: "succeeded", count: 2, latestAt: "2026-09-17T03:00:00.000Z" },
        { platform: "vimeo", status: "failed", count: 1, latestAt: "2026-09-17T03:01:00.000Z" }
      ],
      taskFailures: [], attempts: [], deliveries: []
    }, window, ["pinterest", "vimeo"]);

    expect(report.platforms).toEqual(["pinterest", "vimeo"]);
    expect(report.byPlatform.pinterest.tasks.total).toBe(2);
    expect(report.byPlatform.vimeo.tasks.failed).toBe(1);
  });
});
