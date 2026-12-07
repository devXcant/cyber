import { NextResponse } from "next/server";
import { db, displayId } from "@cinder/db";
import { putObject } from "@cinder/objects";
import { audit } from "@cinder/security";
import { clientIp, requireSession, requireWrite } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const sql = db();
  const items = await sql`
    SELECT * FROM reports
    WHERE organization_id = ${auth.session.organizationId}
    ORDER BY created_at DESC
  `;
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as { caseId?: string; title?: string };
  const sql = db();
  let caseId: string | null = null;
  let caseTitle = body.title?.trim() || "Incident report";
  if (body.caseId) {
    const cases = await sql<{ id: string; title: string; display_id: string; status: string }[]>`
      SELECT id, title, display_id, status FROM cases
      WHERE organization_id = ${auth.session.organizationId}
        AND (id::text = ${body.caseId} OR display_id = ${body.caseId})
    `;
    if (!cases[0]) return NextResponse.json({ error: "case not found" }, { status: 404 });
    caseId = cases[0].id;
    caseTitle = body.title?.trim() || `Report ${cases[0].display_id}`;
    const actions = await sql`
      SELECT command_type, rollback_status, commit_hash, created_at
      FROM actions WHERE organization_id = ${auth.session.organizationId} AND case_id = ${caseId}
      ORDER BY created_at ASC
    `;
    const grants = await sql`
      SELECT status, kind, scopes, created_at FROM authorization_grants
      WHERE organization_id = ${auth.session.organizationId} AND case_id = ${caseId}
    `;
    const text = [
      `# ${caseTitle}`,
      ``,
      `Case ${cases[0].display_id} · ${cases[0].status}`,
      `Generated ${new Date().toISOString()}`,
      ``,
      `## Grants`,
      ...grants.map((g) => `- ${g.kind} ${g.status} ${(g.scopes ?? []).join(",")}`),
      ``,
      `## Actions`,
      ...actions.map((a) => `- ${a.created_at} ${a.command_type} ${a.rollback_status} ${a.commit_hash ?? ""}`),
    ].join("\n");
    const stored = await putObject(
      `${auth.session.organizationId}/reports/${cases[0].display_id}-${Date.now()}.md`,
      Buffer.from(text),
      "text/markdown",
    );
    const rows = await sql`
      INSERT INTO reports (organization_id, case_id, display_id, title, object_key, sha256, created_by)
      VALUES (
        ${auth.session.organizationId}, ${caseId}, ${displayId("RPT")}, ${caseTitle},
        ${stored.key}, ${stored.sha256}, ${auth.session.userId}
      )
      RETURNING *
    `;
    await audit({
      session: auth.session,
      action: "report.create",
      entityType: "report",
      entityId: rows[0]?.id,
      ip: clientIp(req),
      after: { key: stored.key, storage: stored.storage },
    });
    return NextResponse.json({ report: rows[0], storage: stored.storage }, { status: 201 });
  }
  return NextResponse.json({ error: "caseId required" }, { status: 400 });
}
