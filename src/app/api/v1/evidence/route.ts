import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { putObject } from "@cinder/objects";
import { audit } from "@cinder/security";
import { clientIp, requireSession, requireWrite } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const sql = db();
  const items = await sql`
    SELECT * FROM evidence
    WHERE organization_id = ${auth.session.organizationId}
    ORDER BY created_at DESC
    LIMIT 80
  `;
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as {
    title?: string;
    incidentId?: string;
    text?: string;
  };
  if (!body.title?.trim() || !body.text) {
    return NextResponse.json({ error: "title and text required" }, { status: 400 });
  }
  const stored = await putObject(
    `${auth.session.organizationId}/evidence/${Date.now()}.txt`,
    Buffer.from(body.text),
    "text/plain",
  );
  const sql = db();
  const rows = await sql`
    INSERT INTO evidence (
      organization_id, incident_id, sha256, object_key, title, size_bytes, content_type, storage
    ) VALUES (
      ${auth.session.organizationId}, ${body.incidentId ?? null}, ${stored.sha256},
      ${stored.key}, ${body.title.trim()}, ${stored.size}, ${"text/plain"}, ${stored.storage}
    )
    RETURNING *
  `;
  await audit({
    session: auth.session,
    action: "evidence.create",
    entityType: "evidence",
    entityId: rows[0]?.id,
    ip: clientIp(req),
    after: stored,
  });
  return NextResponse.json(rows[0], { status: 201 });
}
