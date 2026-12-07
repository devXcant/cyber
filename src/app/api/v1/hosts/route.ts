import { NextResponse } from "next/server";
import { db, displayId } from "@cinder/db";
import { audit } from "@cinder/security";
import { clientIp, requireSession, requireWrite } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const sql = db();
  const items = await sql`
    SELECT h.*, a.last_heartbeat_at, a.version AS agent_version
    FROM hosts h
    LEFT JOIN agents a ON a.id = h.agent_id
    WHERE h.organization_id = ${auth.session.organizationId}
    ORDER BY h.created_at DESC
  `;
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as { name?: string };
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "name required" }, { status: 400 });
  }
  const sql = db();
  const rows = await sql`
    INSERT INTO hosts (organization_id, display_id, name, status)
    VALUES (${auth.session.organizationId}, ${displayId("HST")}, ${body.name.trim()}, ${"pending"})
    RETURNING *
  `;
  await audit({
    session: auth.session,
    action: "host.create",
    entityType: "host",
    entityId: rows[0]?.id,
    ip: clientIp(req),
    after: rows[0],
  });
  return NextResponse.json(rows[0], { status: 201 });
}
