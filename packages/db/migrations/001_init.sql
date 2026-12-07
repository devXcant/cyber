CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_id text NOT NULL UNIQUE,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email citext NOT NULL UNIQUE,
  password_hash text NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  disabled_at timestamptz
);

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

CREATE TABLE IF NOT EXISTS roles (
  id text PRIMARY KEY,
  description text NOT NULL
);

INSERT INTO roles (id, description) VALUES
  ('owner', 'Organization owner'),
  ('admin', 'Administrator'),
  ('operator', 'Incident operator'),
  ('member', 'Member'),
  ('auditor', 'Read-only auditor')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  user_id uuid NOT NULL REFERENCES users(id),
  role_id text NOT NULL REFERENCES roles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

CREATE TABLE IF NOT EXISTS assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  display_id text NOT NULL UNIQUE,
  kind text NOT NULL,
  name text NOT NULL,
  aliases text[] NOT NULL DEFAULT '{}',
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_match_at timestamptz,
  match_count int NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  display_id text NOT NULL UNIQUE,
  title text NOT NULL,
  client_name text NOT NULL DEFAULT '',
  sector text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft',
  playbook_id text,
  notes text NOT NULL DEFAULT '',
  ransom_ask_usd numeric,
  fee_quote_usd numeric,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  case_id uuid NOT NULL REFERENCES cases(id),
  display_id text NOT NULL UNIQUE,
  title text NOT NULL,
  severity text NOT NULL DEFAULT 'info',
  status text NOT NULL DEFAULT 'open',
  source text NOT NULL DEFAULT 'manual',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_id text NOT NULL UNIQUE,
  organization_id uuid REFERENCES organizations(id),
  source text NOT NULL,
  kind text NOT NULL,
  title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  url text NOT NULL DEFAULT '',
  published_at timestamptz,
  ingested_at timestamptz NOT NULL DEFAULT now(),
  severity text NOT NULL DEFAULT 'info',
  confidence numeric NOT NULL DEFAULT 0.55,
  hints jsonb NOT NULL DEFAULT '[]',
  cves text[] NOT NULL DEFAULT '{}',
  vendor text NOT NULL DEFAULT '',
  product text NOT NULL DEFAULT '',
  ransomware_use boolean NOT NULL DEFAULT false,
  raw_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS case_signals (
  case_id uuid NOT NULL REFERENCES cases(id),
  signal_id uuid NOT NULL REFERENCES signals(id),
  PRIMARY KEY (case_id, signal_id)
);

CREATE TABLE IF NOT EXISTS signal_asset_matches (
  signal_id uuid NOT NULL REFERENCES signals(id),
  asset_id uuid NOT NULL REFERENCES assets(id),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  PRIMARY KEY (signal_id, asset_id)
);

CREATE TABLE IF NOT EXISTS case_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id uuid NOT NULL REFERENCES cases(id),
  position int NOT NULL,
  title text NOT NULL,
  detail text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'pending'
);

CREATE TABLE IF NOT EXISTS playbooks (
  id text PRIMARY KEY,
  name text NOT NULL,
  family text NOT NULL,
  summary text NOT NULL,
  triggers text[] NOT NULL DEFAULT '{}',
  steps jsonb NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS ingest_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  display_id text NOT NULL UNIQUE,
  status text NOT NULL,
  source_stats jsonb NOT NULL DEFAULT '{}',
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);

CREATE TABLE IF NOT EXISTS audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id),
  actor_user_id uuid REFERENCES users(id),
  actor_type text NOT NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  ip text,
  user_agent text,
  before jsonb,
  after jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_events_org_created_idx
  ON audit_events (organization_id, created_at DESC);

CREATE TABLE IF NOT EXISTS hosts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  display_id text NOT NULL UNIQUE,
  name text NOT NULL,
  agent_id uuid,
  status text NOT NULL DEFAULT 'pending',
  last_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  host_id uuid REFERENCES hosts(id),
  public_key text NOT NULL UNIQUE,
  version text NOT NULL DEFAULT '0.1.0',
  enrolled_at timestamptz,
  revoked_at timestamptz,
  last_heartbeat_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agent_enrollment_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  host_id uuid REFERENCES hosts(id),
  challenge text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS authorization_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  case_id uuid REFERENCES cases(id),
  incident_id uuid REFERENCES incidents(id),
  host_id uuid REFERENCES hosts(id),
  approved_by uuid REFERENCES users(id),
  approved_at timestamptz,
  expires_at timestamptz,
  scopes text[] NOT NULL DEFAULT '{}',
  nonce text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'PENDING',
  signature text,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

CREATE TABLE IF NOT EXISTS agent_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  agent_id uuid REFERENCES agents(id),
  host_id uuid REFERENCES hosts(id),
  case_id uuid REFERENCES cases(id),
  incident_id uuid REFERENCES incidents(id),
  authorization_id uuid REFERENCES authorization_grants(id),
  command_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'queued',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agent_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES agent_jobs(id),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  ok boolean NOT NULL,
  output jsonb NOT NULL DEFAULT '{}',
  rollback jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS findings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  incident_id uuid REFERENCES incidents(id),
  host_id uuid REFERENCES hosts(id),
  kind text NOT NULL,
  title text NOT NULL,
  detail text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  incident_id uuid REFERENCES incidents(id),
  sha256 text,
  object_key text,
  title text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  case_id uuid REFERENCES cases(id),
  incident_id uuid REFERENCES incidents(id),
  host_id uuid REFERENCES hosts(id),
  authorization_id uuid REFERENCES authorization_grants(id),
  actor_user_id uuid REFERENCES users(id),
  command_type text NOT NULL,
  previous_state jsonb,
  requested_state jsonb,
  result jsonb,
  rollback jsonb,
  rollback_status text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  name text NOT NULL,
  rules jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  user_id uuid REFERENCES users(id),
  kind text NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  incident_id uuid REFERENCES incidents(id),
  kind text NOT NULL,
  status text NOT NULL DEFAULT 'not_implemented',
  output jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS lab_operator_state (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  organization_id uuid REFERENCES organizations(id),
  state jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS schema_migrations (
  id text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);
