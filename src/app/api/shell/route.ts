import { NextResponse } from "next/server";
import { getShell, openShell, runShell } from "@/lib/shell";
import { requireLab } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireLab();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    command?: string;
    fresh?: boolean;
  };
  if (body.fresh || !body.id) {
    const session = openShell();
    return NextResponse.json(session);
  }
  if (!getShell(body.id)) return NextResponse.json({ error: "no session" }, { status: 404 });
  if (!body.command?.trim()) return NextResponse.json(getShell(body.id));
  const session = await runShell(body.id, body.command);
  return NextResponse.json(session);
}
