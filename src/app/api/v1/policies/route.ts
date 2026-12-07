import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { audit } from "@cinder/security";
import { clientIp, requireAdmin, requireSession } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const sql = db();
  const items = await sql`
    SELECT * FROM policies
    WHERE organization_id = ${auth.session.organizationId}
    ORDER BY created_at DESC
  `;
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    rules?: Record<string, unknown>;
  };
  if (!body.name?.trim()) {
    return NextResponse.json({ error: "name required" }, { status: 400 });
  }
  const sql = db();
  const rows = await sql`
    INSERT INTO policies (organization_id, name, rules)
    VALUES (
      ${auth.session.organizationId}, ${body.name.trim()},
      ${JSON.stringify(body.rules ?? { autoExec: false })}::jsonb
    )
    RETURNING *
  `;
  await audit({
    session: auth.session,
    action: "policy.create",
    entityType: "policy",
    entityId: rows[0]?.id,
    ip: clientIp(req),
    after: rows[0],
  });
  return NextResponse.json(rows[0], { status: 201 });
}
