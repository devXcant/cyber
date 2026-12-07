import { NextResponse } from "next/server";
import { PLAYBOOKS } from "@/lib/playbooks";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ items: PLAYBOOKS });
}
