import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { requireSession } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const sql = db();
  const items = await sql`
    SELECT r.*, i.display_id AS incident_display_id, i.title AS incident_title
    FROM ai_runs r
    LEFT JOIN incidents i ON i.id = r.incident_id
    WHERE r.organization_id = ${auth.session.organizationId}
    ORDER BY r.created_at DESC
    LIMIT 40
  `;
  return NextResponse.json({ items });
}
