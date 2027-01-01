CREATE TABLE IF NOT EXISTS platform_demand_daily (
  day date NOT NULL,
  platform text NOT NULL,
  reason text NOT NULL CHECK (reason IN ('planned','paused','unavailable')),
  request_count bigint NOT NULL DEFAULT 1,
  PRIMARY KEY(day,platform,reason)
);
DO $migration$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='tikdd_api') THEN
    GRANT SELECT, INSERT, UPDATE ON platform_demand_daily TO tikdd_api;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='tikdd_admin') THEN
    GRANT SELECT ON platform_demand_daily TO tikdd_admin;
    GRANT SELECT(platform,provider_id,status,attempt_order,failure_code,started_at,finished_at,terminal_at,observation_class,region)
      ON provider_resolution_observations TO tikdd_admin;
  END IF;
END
$migration$;
