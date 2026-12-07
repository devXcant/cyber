import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { audit } from "@cinder/security";
import { clientIp, requireAdmin } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as { hostId?: string; hours?: number };
  const token = `ENR-${randomBytes(16).toString("hex")}`;
  const expiresAt = new Date(Date.now() + (body.hours ?? 24) * 60 * 60 * 1000);
  const sql = db();
  let hostId: string | null = null;
  if (body.hostId) {
    const hosts = await sql<{ id: string }[]>`
      SELECT id FROM hosts
      WHERE organization_id = ${auth.session.organizationId}
        AND (id::text = ${body.hostId} OR display_id = ${body.hostId})
      LIMIT 1
    `;
    hostId = hosts[0]?.id ?? null;
    if (!hostId) return NextResponse.json({ error: "host not found" }, { status: 404 });
  }
  const rows = await sql<{ id: string }[]>`
    INSERT INTO agent_enrollment_challenges (
      organization_id, host_id, challenge, expires_at
    ) VALUES (
      ${auth.session.organizationId}, ${hostId}, ${token}, ${expiresAt}
    )
    RETURNING id
  `;
  await audit({
    session: auth.session,
    action: "agent.enroll_challenge",
    entityType: "agent_enrollment_challenge",
    entityId: rows[0]?.id,
    ip: clientIp(req),
    after: { expiresAt, hostId },
  });
  return NextResponse.json({ id: rows[0]?.id, token, expiresAt }, { status: 201 });
}
