import { NextResponse } from "next/server";
import { db, displayId } from "@cinder/db";
import { audit } from "@cinder/security";
import { ASSET_KINDS } from "@cinder/types";
import { clientIp, requireSession, requireWrite } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const sql = db();
  const items = await sql`
    SELECT * FROM assets
    WHERE organization_id = ${auth.session.organizationId}
    ORDER BY created_at DESC
  `;
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as {
    kind?: string;
    name?: string;
    aliases?: string[];
    notes?: string;
  };
  if (!body.name?.trim() || !body.kind || !(ASSET_KINDS as readonly string[]).includes(body.kind)) {
    return NextResponse.json({ error: "name and valid kind required" }, { status: 400 });
  }
  const sql = db();
  const rows = await sql`
    INSERT INTO assets (organization_id, display_id, kind, name, aliases, notes, status)
    VALUES (
      ${auth.session.organizationId}, ${displayId("AST")}, ${body.kind},
      ${body.name.trim()}, ${body.aliases ?? [body.name.trim().toLowerCase()]},
      ${body.notes?.trim() ?? ""}, ${"active"}
    )
    RETURNING *
  `;
  const item = rows[0];
  await audit({
    session: auth.session,
    action: "asset.create",
    entityType: "asset",
    entityId: item?.id,
    ip: clientIp(req),
    after: item,
  });
  return NextResponse.json(item, { status: 201 });
}
