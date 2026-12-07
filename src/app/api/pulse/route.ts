import { NextResponse } from "next/server";
import { buildPulse } from "@/lib/pulse";
import { requireSession } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  return NextResponse.json(buildPulse());
}
