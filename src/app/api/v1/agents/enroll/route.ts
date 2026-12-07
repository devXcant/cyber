import { createPublicKey } from "node:crypto";
import { NextResponse } from "next/server";
import { db, displayId } from "@cinder/db";
import { audit } from "@cinder/security";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const token = req.headers.get("x-cinder-enroll") ?? "";
  const body = (await req.json().catch(() => ({}))) as {
    token?: string;
    publicKey?: string;
    hostname?: string;
    version?: string;
    challengeId?: string;
  };
  const enrollToken = body.token || token;
  if (!body.publicKey || !enrollToken) {
    return NextResponse.json({ error: "publicKey and token required" }, { status: 400 });
  }
  try {
    createPublicKey(body.publicKey);
  } catch {
    return NextResponse.json({ error: "invalid public key" }, { status: 400 });
  }
  const sql = db();
  const challenge = await sql<{
    id: string;
    organization_id: string;
    host_id: string | null;
    expires_at: Date;
    consumed_at: Date | null;
  }[]>`
    SELECT id, organization_id, host_id, expires_at, consumed_at
    FROM agent_enrollment_challenges
    WHERE challenge = ${enrollToken}
    LIMIT 1
  `;
  const row = challenge[0];
  if (!row || row.consumed_at || row.expires_at.getTime() <= Date.now()) {
    return NextResponse.json({ error: "enrollment challenge invalid or expired" }, { status: 403 });
  }
  const existing = await sql<{ id: string }[]>`
    SELECT id FROM agents WHERE public_key = ${body.publicKey}
  `;
  if (existing[0]) {
    return NextResponse.json({ error: "agent already enrolled" }, { status: 409 });
  }
  let hostId = row.host_id;
  if (!hostId) {
    const hosts = await sql<{ id: string }[]>`
      INSERT INTO hosts (organization_id, display_id, name, status)
      VALUES (
        ${row.organization_id}, ${displayId("HST")},
        ${body.hostname ?? "endpoint"}, ${"enrolled"}
      )
      RETURNING id
    `;
    hostId = hosts[0]?.id ?? null;
  }
  if (!hostId) throw new Error("host create failed");
  const agents = await sql<{ id: string }[]>`
    INSERT INTO agents (
      organization_id, host_id, public_key, version, enrolled_at
    ) VALUES (
      ${row.organization_id}, ${hostId}, ${body.publicKey},
      ${body.version ?? "0.1.0"}, now()
    )
    RETURNING id
  `;
  const agentId = agents[0]?.id;
  if (!agentId) throw new Error("agent create failed");
  await sql`UPDATE hosts SET agent_id = ${agentId}, status = ${"enrolled"} WHERE id = ${hostId}`;
  await sql`UPDATE agent_enrollment_challenges SET consumed_at = now() WHERE id = ${row.id}`;
  const created = { agentId, hostId, organizationId: row.organization_id };
  await audit({
    actorType: "agent",
    action: "agent.enroll",
    entityType: "agent",
    entityId: created.agentId,
    after: { hostId: created.hostId, hostname: body.hostname },
  });
  return NextResponse.json(created, { status: 201 });
}
