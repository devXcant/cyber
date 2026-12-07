import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { requireSession } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const sql = db();
  const items = await sql`SELECT * FROM intel_source_health ORDER BY source`;
  const clusters = await sql`
    SELECT * FROM signal_clusters
    WHERE organization_id = ${auth.session.organizationId}
    ORDER BY updated_at DESC
    LIMIT 40
  `;
  return NextResponse.json({ items, clusters });
}
