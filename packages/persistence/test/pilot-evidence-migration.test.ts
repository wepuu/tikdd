import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("pilot evidence migration", () => {
  it("allows cleanup to lock expired rows without modifying any sampled facts", () => {
    const migration = readFileSync(new URL("../../../infra/migrations/0023_terminal_resolution_evidence.sql", import.meta.url), "utf8");
    expect(migration).toContain("GRANT SELECT,DELETE,UPDATE (observation_id) ON provider_resolution_observations TO tikdd_ops");
    expect(migration).not.toMatch(/GRANT (?:ALL|[^;]*UPDATE\s+ON)\s*provider_resolution_observations/i);
    const table = migration.split("CREATE TABLE IF NOT EXISTS provider_resolution_observations (")[1]?.split(");")[0];
    expect(table).toContain("expires_at TIMESTAMPTZ NOT NULL");
    expect(table).not.toMatch(/task_id|candidate_id|caller_id|url|cookie|header|payload|token/i);
  });

  it("creates sanitized source, aggregate, review, evaluator, and cleanup boundaries", () => {
    const migration = readFileSync(new URL("../../../infra/migrations/0010_pilot_evidence.sql", import.meta.url), "utf8");
    for (const table of ["provider_delivery_outcomes", "provider_daily_evidence", "provider_late_evidence_counts", "provider_calibration_proposals", "provider_evidence_reviews", "provider_evidence_export_audit", "provider_evidence_evaluator_runs"]) {
      expect(migration).toContain(`CREATE TABLE IF NOT EXISTS ${table}`);
    }
    expect(migration).toContain("observation_class IN ('canary', 'internal', 'public')");
    expect(migration).toContain("provider_delivery_outcomes_cleanup_idx");
    expect(migration).not.toMatch(/submitted_url|canonical_url.*provider_delivery_outcomes|candidate_id UUID|format_id.*provider_delivery_outcomes|caller_id|cookie|header|payload/);
  });
});
