import { NextResponse } from "next/server";
import { runBackup } from "@/lib/server/backup";
import { requireOwner } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function POST() {
  const auth = await requireOwner();
  if (auth.error) return auth.error;
  try {
    const result = await runBackup();
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "backup failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
