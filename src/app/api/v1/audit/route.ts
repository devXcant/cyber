import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { requireSession } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const url = new URL(req.url);
  const limit = Math.min(Number(url.searchParams.get("limit") ?? "80") || 80, 200);
  const sql = db();
  const items = await sql`
    SELECT
      a.id, a.action, a.entity_type, a.entity_id, a.actor_type, a.actor_user_id,
      a.ip, a.before, a.after, a.created_at, u.email::text AS actor_email
    FROM audit_events a
    LEFT JOIN users u ON u.id = a.actor_user_id
    WHERE a.organization_id = ${auth.session.organizationId}
       OR (a.organization_id IS NULL AND a.actor_user_id = ${auth.session.userId})
    ORDER BY a.created_at DESC
    LIMIT ${limit}
  `;
  return NextResponse.json({ items });
}
