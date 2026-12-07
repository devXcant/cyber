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
  const cases = await sql<{ id: string }[]>`
    SELECT id FROM cases
    WHERE organization_id = ${auth.session.organizationId}
      AND (id::text = ${id} OR display_id = ${id})
    LIMIT 1
  `;
  const item = cases[0];
  if (!item) return NextResponse.json({ error: "not found" }, { status: 404 });
  const items = await sql<{ at: Date; kind: string; title: string; ref: string | null }[]>`
    SELECT created_at AS at, 'audit' AS kind, action AS title, entity_id AS ref
    FROM audit_events
    WHERE organization_id = ${auth.session.organizationId}
      AND (
        (entity_type = 'case' AND entity_id = ${item.id})
        OR entity_id IN (SELECT id::text FROM incidents WHERE case_id = ${item.id})
        OR entity_id IN (SELECT id::text FROM authorization_grants WHERE case_id = ${item.id})
        OR entity_id IN (SELECT id::text FROM actions WHERE case_id = ${item.id})
      )
    UNION ALL
    SELECT created_at, 'action', command_type, id::text
    FROM actions
    WHERE organization_id = ${auth.session.organizationId} AND case_id = ${item.id}
    UNION ALL
    SELECT created_at, 'grant', status || ' ' || kind, id::text
    FROM authorization_grants
    WHERE organization_id = ${auth.session.organizationId} AND case_id = ${item.id}
    ORDER BY at DESC
    LIMIT 120
  `;
  return NextResponse.json({ items });
}
