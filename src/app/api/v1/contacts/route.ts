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
    SELECT id, name, email, created_at
    FROM emergency_contacts
    WHERE organization_id = ${auth.session.organizationId}
    ORDER BY created_at ASC
  `;
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as { name?: string; email?: string };
  const email = body.email?.trim().toLowerCase();
  const name = body.name?.trim();
  if (!email || !name) {
    return NextResponse.json({ error: "name and email required" }, { status: 400 });
  }
  const sql = db();
  const rows = await sql`
    INSERT INTO emergency_contacts (organization_id, name, email)
    VALUES (${auth.session.organizationId}, ${name}, ${email})
    ON CONFLICT (organization_id, email) DO UPDATE SET name = excluded.name
    RETURNING *
  `;
  await audit({
    session: auth.session,
    action: "emergency_contact.upsert",
    entityType: "emergency_contact",
    entityId: rows[0]?.id,
    ip: clientIp(req),
    after: { email, name },
  });
  return NextResponse.json(rows[0], { status: 201 });
}
