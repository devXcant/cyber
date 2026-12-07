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
    SELECT
      c.id, c.display_id, c.title, c.client_name, c.sector, c.status,
      c.playbook_id, c.notes, c.ransom_ask_usd, c.fee_quote_usd,
      c.created_at, c.updated_at,
      (SELECT count(*)::int FROM incidents i WHERE i.case_id = c.id) AS incident_count
    FROM cases c
    WHERE c.organization_id = ${auth.session.organizationId}
    ORDER BY c.updated_at DESC
  `;
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as {
    title?: string;
    clientName?: string;
    sector?: string;
    notes?: string;
    playbookId?: string;
  };
  const title = body.title?.trim() || body.clientName?.trim();
  if (!title) {
    return NextResponse.json({ error: "title required" }, { status: 400 });
  }
  const sql = db();
  const caseRows = await sql<{
    id: string;
    display_id: string;
    title: string;
    status: string;
  }[]>`
    INSERT INTO cases (
      organization_id, display_id, title, client_name, sector, status,
      playbook_id, notes, created_by
    ) VALUES (
      ${auth.session.organizationId}, ${displayId("CAS")}, ${title},
      ${body.clientName?.trim() || title}, ${body.sector?.trim() || ""}, ${"draft"},
      ${body.playbookId ?? null}, ${body.notes?.trim() || ""}, ${auth.session.userId}
    )
    RETURNING id, display_id, title, status
  `;
  const rows = caseRows[0];
  if (!rows) throw new Error("case create failed");
  await sql`
    INSERT INTO incidents (
      organization_id, case_id, display_id, title, severity, status, source
    ) VALUES (
      ${auth.session.organizationId}, ${rows.id}, ${displayId("INC")},
      ${title}, ${"info"}, ${"open"}, ${"manual"}
    )
  `;
  await audit({
    session: auth.session,
    action: "case.create",
    entityType: "case",
    entityId: rows.id,
    ip: clientIp(req),
    after: rows,
  });
  return NextResponse.json(rows, { status: 201 });
}
