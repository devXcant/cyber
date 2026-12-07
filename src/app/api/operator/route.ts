import { NextResponse } from "next/server";
import {
  assess,
  contain,
  grantAccess,
  peek,
  plantCanary,
  readState,
  note,
  redact,
  requestAccess,
} from "@/lib/operator";
import { requireLab } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireLab();
  if (auth.error) return auth.error;
  return NextResponse.json(redact(readState()));
}

export async function POST(req: Request) {
  const auth = await requireLab();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as { action?: string; key?: string; line?: string };
  if (body.line) {
    const line = body.line.trim();
    const [word, arg] = line.split(/\s+/, 2);
    const cmd = (word ?? "").toLowerCase();
    if (cmd === "grant") return NextResponse.json(redact(grantAccess(arg ?? "")));
    if (cmd === "plant") return NextResponse.json(redact(plantCanary()));
    if (cmd === "request") return NextResponse.json(redact(requestAccess()));
    if (cmd === "assess") return NextResponse.json(redact(await assess()));
    if (cmd === "contain") return NextResponse.json(redact(await contain()));
    if (cmd === "peek" || cmd === "status") return NextResponse.json(redact(peek()));
    return NextResponse.json(
      redact(note("commands: plant · request · grant <key> · assess · contain · status")),
    );
  }
  switch (body.action) {
    case "peek":
      return NextResponse.json(redact(peek()));
    case "plant":
      return NextResponse.json(redact(plantCanary()));
    case "request":
      return NextResponse.json(redact(requestAccess()));
    case "grant":
      return NextResponse.json(redact(grantAccess(body.key ?? "")));
    case "assess":
      return NextResponse.json(redact(await assess()));
    case "contain":
      return NextResponse.json(redact(await contain()));
    default:
      return NextResponse.json({ error: "unknown action" }, { status: 400 });
  }
}
