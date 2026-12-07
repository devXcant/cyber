import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { requireSession } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const sql = db();
  const items = await sql`
    SELECT * FROM vulnerabilities
    WHERE organization_id = ${auth.session.organizationId} OR organization_id IS NULL
    ORDER BY published_at DESC NULLS LAST
    LIMIT 100
  `;
  return NextResponse.json({ items });
}
