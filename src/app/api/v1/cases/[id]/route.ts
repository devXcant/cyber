import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { audit } from "@cinder/security";
import { CASE_STATUSES } from "@cinder/types";
import { clientIp, requireSession, requireWrite } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const { id } = await ctx.params;
  const sql = db();
  const cases = await sql`
    SELECT * FROM cases
    WHERE organization_id = ${auth.session.organizationId}
      AND (id::text = ${id} OR display_id = ${id})
    LIMIT 1
  `;
  const item = cases[0];
  if (!item) return NextResponse.json({ error: "not found" }, { status: 404 });
  const incidents = await sql`
    SELECT * FROM incidents
    WHERE case_id = ${item.id} AND organization_id = ${auth.session.organizationId}
    ORDER BY created_at ASC
  `;
  const steps = await sql`
    SELECT * FROM case_steps WHERE case_id = ${item.id} ORDER BY position ASC
  `;
  return NextResponse.json({ case: item, incidents, steps });
}

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as {
    status?: string;
    notes?: string;
    title?: string;
  };
  if (body.status && !(CASE_STATUSES as readonly string[]).includes(body.status)) {
    return NextResponse.json({ error: "invalid status" }, { status: 400 });
  }
  const sql = db();
  const current = await sql`
    SELECT * FROM cases
    WHERE organization_id = ${auth.session.organizationId}
      AND (id::text = ${id} OR display_id = ${id})
    LIMIT 1
  `;
  const before = current[0];
  if (!before) return NextResponse.json({ error: "not found" }, { status: 404 });
  const rows = await sql`
    UPDATE cases SET
      status = ${body.status ?? before.status},
      notes = ${body.notes ?? before.notes},
      title = ${body.title?.trim() || before.title},
      updated_at = now()
    WHERE id = ${before.id}
    RETURNING *
  `;
  const after = rows[0];
  await audit({
    session: auth.session,
    action: "case.patch",
    entityType: "case",
    entityId: before.id,
    ip: clientIp(req),
    before,
    after,
  });
  return NextResponse.json(after);
}
