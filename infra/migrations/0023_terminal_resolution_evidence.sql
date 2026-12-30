BEGIN;

-- Capture each committed route once. The random group is local to this projection,
-- never stored on the task and never exported in a daily summary.
ALTER TABLE resolve_tasks ADD COLUMN IF NOT EXISTS resolution_captured BOOLEAN NOT NULL DEFAULT FALSE;
CREATE TABLE IF NOT EXISTS provider_resolution_observations (
  observation_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sample_id UUID NOT NULL,
  provider_id TEXT NOT NULL,
  platform TEXT NOT NULL,
  region TEXT NOT NULL,
  observation_class TEXT NOT NULL CHECK (observation_class IN ('public','internal')),
  status TEXT NOT NULL CHECK (status IN ('succeeded','failed')),
  failure_code TEXT,
  started_at TIMESTAMPTZ NOT NULL,
  finished_at TIMESTAMPTZ NOT NULL,
  terminal_at TIMESTAMPTZ NOT NULL,
  attempt_order INTEGER NOT NULL,
  fallback_depth INTEGER NOT NULL,
  result_format_count INTEGER NOT NULL,
  candidate_count INTEGER NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS resolution_observations_terminal_idx ON provider_resolution_observations (terminal_at);
CREATE INDEX IF NOT EXISTS resolution_observations_expiry_idx ON provider_resolution_observations (expires_at, observation_id);

-- Never manufacture v2 history from an already pruned ledger.
CREATE TABLE IF NOT EXISTS resolution_evidence_cutover (
  version INTEGER PRIMARY KEY CHECK (version=2),
  first_day DATE NOT NULL
);
INSERT INTO resolution_evidence_cutover(version,first_day)
SELECT 2, CASE WHEN EXISTS (SELECT FROM provider_daily_evidence)
                 OR EXISTS (SELECT FROM resolve_tasks)
                 OR EXISTS (SELECT FROM provider_delivery_outcomes)
               THEN (now() AT TIME ZONE 'UTC')::date + 1 ELSE '-infinity'::date END
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION capture_terminal_resolution() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  sample UUID := gen_random_uuid();
BEGIN
  NEW.resolution_captured := TRUE;
  INSERT INTO public.provider_resolution_observations (
    sample_id,provider_id,platform,region,observation_class,status,failure_code,
    started_at,finished_at,terminal_at,attempt_order,fallback_depth,
    result_format_count,candidate_count,expires_at
  )
  SELECT sample, a.provider_id,a.platform,a.region,NEW.observation_class,
    CASE WHEN a.won THEN 'succeeded' ELSE 'failed' END,
    CASE WHEN a.won THEN NULL ELSE a.failure_code END,
    a.started_at,a.finished_at,NEW.updated_at,row_number() OVER (ORDER BY a.id)::int,
    (SELECT greatest(count(DISTINCT provider_id)-1,0)::int FROM public.provider_attempts WHERE task_id=NEW.id),
    CASE WHEN a.won THEN coalesce(jsonb_array_length(NEW.result->'formats'),0) ELSE 0 END,
    CASE WHEN a.won THEN (SELECT count(*)::int FROM public.delivery_candidates
      WHERE task_id=NEW.id AND provider_id=a.provider_id) ELSE 0 END,
    NEW.updated_at + interval '35 days'
  FROM (
    SELECT pa.*, (pa.status='succeeded' AND NEW.status='succeeded'
      AND NEW.result->'provenance'->>'provider'=pa.provider_id) AS won
    FROM public.provider_attempts pa WHERE pa.task_id=NEW.id
  ) a;
  RETURN NEW;
END $$;

CREATE OR REPLACE TRIGGER resolve_task_terminal_evidence
BEFORE UPDATE OF status ON resolve_tasks FOR EACH ROW
WHEN (NOT OLD.resolution_captured AND OLD.status IN ('queued','detecting','resolving')
      AND NEW.status IN ('succeeded','failed'))
EXECUTE FUNCTION capture_terminal_resolution();

DO $grant$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='tikdd_worker') THEN
    GRANT INSERT ON provider_resolution_observations TO tikdd_worker;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='tikdd_api') THEN
    GRANT INSERT ON provider_resolution_observations TO tikdd_api;
  END IF;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='tikdd_ops') THEN
    -- FOR UPDATE SKIP LOCKED requires UPDATE on at least one column.
    -- Keep the sampled outcome and all attribution columns immutable to cleanup.
    GRANT SELECT,DELETE,UPDATE (observation_id) ON provider_resolution_observations TO tikdd_ops;
    GRANT SELECT ON resolution_evidence_cutover TO tikdd_ops;
  END IF;
END $grant$;
COMMIT;
