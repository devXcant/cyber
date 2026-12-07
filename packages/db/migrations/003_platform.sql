CREATE TABLE IF NOT EXISTS intel_source_health (
  source text PRIMARY KEY,
  last_ok_at timestamptz,
  last_error_at timestamptz,
  last_error text,
  consecutive_failures int NOT NULL DEFAULT 0,
  backoff_until timestamptz,
  fetched int NOT NULL DEFAULT 0,
  created int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS signal_clusters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id),
  display_id text NOT NULL UNIQUE,
  key text NOT NULL,
  title text NOT NULL,
  severity text NOT NULL DEFAULT 'info',
  signal_count int NOT NULL DEFAULT 0,
  cves text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, key)
);

CREATE TABLE IF NOT EXISTS cluster_signals (
  cluster_id uuid NOT NULL REFERENCES signal_clusters(id) ON DELETE CASCADE,
  signal_id uuid NOT NULL REFERENCES signals(id) ON DELETE CASCADE,
  PRIMARY KEY (cluster_id, signal_id)
);

CREATE TABLE IF NOT EXISTS vulnerabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id),
  cve text NOT NULL,
  title text NOT NULL,
  severity text NOT NULL DEFAULT 'info',
  source text NOT NULL,
  url text NOT NULL DEFAULT '',
  published_at timestamptz,
  ransomware_use boolean NOT NULL DEFAULT false,
  signal_id uuid REFERENCES signals(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cve, source)
);

ALTER TABLE evidence
  ADD COLUMN IF NOT EXISTS size_bytes bigint,
  ADD COLUMN IF NOT EXISTS content_type text,
  ADD COLUMN IF NOT EXISTS storage text NOT NULL DEFAULT 'local';

CREATE TABLE IF NOT EXISTS reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  case_id uuid REFERENCES cases(id),
  display_id text NOT NULL UNIQUE,
  title text NOT NULL,
  object_key text,
  sha256 text,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key text PRIMARY KEY,
  count int NOT NULL,
  reset_at timestamptz NOT NULL
);
