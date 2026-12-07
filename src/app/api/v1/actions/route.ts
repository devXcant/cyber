import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { requireSession } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const sql = db();
  const items = await sql`
    SELECT
      id, command_type, rollback_status, commit_hash, reverts_action_id,
      host_id, case_id, verified_at, created_at
    FROM actions
    WHERE organization_id = ${auth.session.organizationId}
    ORDER BY created_at DESC
    LIMIT 100
  `;
  return NextResponse.json({ items });
}
