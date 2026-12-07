import { createPublicKey, verify } from "node:crypto";
import { db } from "@cinder/db";

export type AgentIdentity = {
  agentId: string;
  hostId: string | null;
  organizationId: string;
  publicKey: string;
};

export async function requireAgent(req: Request, bodyText: string): Promise<AgentIdentity | null> {
  const timestamp = req.headers.get("x-cinder-timestamp");
  const nonce = req.headers.get("x-cinder-nonce");
  const signature = req.headers.get("x-cinder-signature");
  const publicKeyHeader = req.headers.get("x-cinder-public-key");
  if (!timestamp || !nonce || !signature || !publicKeyHeader) return null;
  const ts = Date.parse(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > 5 * 60 * 1000) return null;
  const pem = Buffer.from(publicKeyHeader, "base64").toString("utf8");
  const sql = db();
  const rows = await sql<{
    id: string;
    host_id: string | null;
    organization_id: string;
    public_key: string;
    revoked_at: Date | null;
  }[]>`
    SELECT id, host_id, organization_id, public_key, revoked_at
    FROM agents
    WHERE public_key = ${pem}
    LIMIT 1
  `;
  const agent = rows[0];
  if (!agent || agent.revoked_at) return null;
  try {
    const key = createPublicKey(agent.public_key);
    const ok = verify(null, Buffer.from(`${timestamp}\n${nonce}\n${bodyText}`), key, Buffer.from(signature, "base64"));
    if (!ok) return null;
  } catch {
    return null;
  }
  return {
    agentId: agent.id,
    hostId: agent.host_id,
    organizationId: agent.organization_id,
    publicKey: agent.public_key,
  };
}
