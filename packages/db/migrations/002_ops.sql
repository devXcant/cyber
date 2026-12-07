ALTER TABLE authorization_grants
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS reason text,
  ADD COLUMN IF NOT EXISTS requested_by uuid REFERENCES users(id);

ALTER TABLE actions
  ADD COLUMN IF NOT EXISTS job_id uuid REFERENCES agent_jobs(id),
  ADD COLUMN IF NOT EXISTS parent_action_id uuid REFERENCES actions(id),
  ADD COLUMN IF NOT EXISTS reverts_action_id uuid REFERENCES actions(id),
  ADD COLUMN IF NOT EXISTS commit_hash text,
  ADD COLUMN IF NOT EXISTS verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS verify_result jsonb;

CREATE TABLE IF NOT EXISTS emergency_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id),
  name text NOT NULL,
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, email)
);

CREATE TABLE IF NOT EXISTS mail_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id),
  kind text NOT NULL,
  to_email text NOT NULL,
  subject text NOT NULL,
  html text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  provider_id text,
  error text,
  attempts int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);

CREATE INDEX IF NOT EXISTS mail_outbox_pending_idx
  ON mail_outbox (status, created_at)
  WHERE status = 'pending';
