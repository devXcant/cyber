import { NextResponse } from "next/server";
import { db, displayId } from "@cinder/db";
import { audit } from "@cinder/security";
import { SEVERITIES } from "@cinder/types";
import { clientIp, requireSession, requireWrite } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const sql = db();
  const items = await sql`
    SELECT * FROM incidents
    WHERE organization_id = ${auth.session.organizationId}
    ORDER BY created_at DESC
  `;
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as {
    caseId?: string;
    title?: string;
    severity?: string;
    source?: string;
  };
  if (!body.caseId || !body.title?.trim()) {
    return NextResponse.json({ error: "caseId and title required" }, { status: 400 });
  }
  if (body.severity && !(SEVERITIES as readonly string[]).includes(body.severity)) {
    return NextResponse.json({ error: "invalid severity" }, { status: 400 });
  }
  const sql = db();
  const parent = await sql<{ id: string }[]>`
    SELECT id FROM cases
    WHERE organization_id = ${auth.session.organizationId}
      AND (id::text = ${body.caseId} OR display_id = ${body.caseId})
    LIMIT 1
  `;
  if (!parent[0]) return NextResponse.json({ error: "case not found" }, { status: 404 });
  const rows = await sql`
    INSERT INTO incidents (
      organization_id, case_id, display_id, title, severity, status, source
    ) VALUES (
      ${auth.session.organizationId}, ${parent[0].id}, ${displayId("INC")},
      ${body.title.trim()}, ${body.severity ?? "info"}, ${"open"}, ${body.source ?? "manual"}
    )
    RETURNING *
  `;
  const item = rows[0];
  await audit({
    session: auth.session,
    action: "incident.create",
    entityType: "incident",
    entityId: item?.id,
    ip: clientIp(req),
    after: item,
  });
  return NextResponse.json(item, { status: 201 });
}
