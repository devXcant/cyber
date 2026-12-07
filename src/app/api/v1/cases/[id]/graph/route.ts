import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { requireSession } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const { id } = await ctx.params;
  const sql = db();
  const cases = await sql<{ id: string; display_id: string; title: string; status: string }[]>`
    SELECT id, display_id, title, status FROM cases
    WHERE organization_id = ${auth.session.organizationId}
      AND (id::text = ${id} OR display_id = ${id})
    LIMIT 1
  `;
  const item = cases[0];
  if (!item) return NextResponse.json({ error: "not found" }, { status: 404 });
  const incidents = await sql<{ id: string; display_id: string; title: string; severity: string; status: string }[]>`
    SELECT id, display_id, title, severity, status FROM incidents
    WHERE case_id = ${item.id} AND organization_id = ${auth.session.organizationId}
  `;
  const hosts = await sql<{ id: string; display_id: string; name: string; status: string }[]>`
    SELECT DISTINCT h.id, h.display_id, h.name, h.status
    FROM hosts h
    WHERE h.organization_id = ${auth.session.organizationId}
      AND (
        h.id IN (SELECT host_id FROM authorization_grants WHERE case_id = ${item.id} AND host_id IS NOT NULL)
        OR h.id IN (SELECT host_id FROM actions WHERE case_id = ${item.id} AND host_id IS NOT NULL)
        OR h.id IN (
          SELECT host_id FROM findings
          WHERE incident_id IN (SELECT id FROM incidents WHERE case_id = ${item.id})
            AND host_id IS NOT NULL
        )
      )
  `;
  const findings = await sql<{ id: string; title: string; kind: string; host_id: string | null; incident_id: string | null }[]>`
    SELECT id, title, kind, host_id, incident_id FROM findings
    WHERE organization_id = ${auth.session.organizationId}
      AND (incident_id IN (SELECT id FROM incidents WHERE case_id = ${item.id})
        OR host_id IN (SELECT host_id FROM authorization_grants WHERE case_id = ${item.id}))
  `;
  const actions = await sql<{ id: string; command_type: string; rollback_status: string | null; host_id: string | null }[]>`
    SELECT id, command_type, rollback_status, host_id FROM actions
    WHERE organization_id = ${auth.session.organizationId} AND case_id = ${item.id}
    ORDER BY created_at DESC
    LIMIT 40
  `;
  const grants = await sql<{ id: string; status: string; kind: string; host_id: string | null }[]>`
    SELECT id, status, kind, host_id FROM authorization_grants
    WHERE organization_id = ${auth.session.organizationId} AND case_id = ${item.id}
  `;
  return NextResponse.json({ case: item, incidents, hosts, findings, actions, grants });
}
