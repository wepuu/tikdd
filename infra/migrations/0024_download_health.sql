-- Non-reversible receipt keys, no task URLs, IPs, tokens or media metadata.
CREATE TABLE IF NOT EXISTS download_health (
  receipt bytea PRIMARY KEY CHECK (octet_length(receipt)=32),
  task_key bytea NOT NULL CHECK (octet_length(task_key)=32),
  provider_id text NOT NULL,
  platform text NOT NULL,
  region text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('cors-download','server-download','navigate','client-process','probe')),
  transport text CHECK (transport IN ('sent','received','failed','aborted','invalid','network')),
  confirmation text CHECK (confirmation IN ('saved','failed')),
  failure_code text,
  duration_ms integer NOT NULL DEFAULT 0,
  observed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS download_health_time_idx ON download_health(observed_at);
CREATE INDEX IF NOT EXISTS download_health_task_idx ON download_health(task_key,provider_id);
