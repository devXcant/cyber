import { NextResponse } from "next/server";
import { peek, readState } from "@/lib/operator";
import { requireLab } from "@/lib/server/guard";
import { audit } from "@cinder/security";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireLab();
  if (auth.error) return auth.error;
  const state = peek();
  const live = readState();
  if (live.releaseKey) {
    await audit({
      session: auth.session,
      action: "lab.host_key.read",
      entityType: "lab_operator",
      entityId: live.callsign,
      ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    });
  }
  return NextResponse.json({
    callsign: live.callsign,
    hostname: live.hostname,
    phase: state.phase,
    releaseKey: live.releaseKey,
    granted: Boolean(live.grantedAt),
    lab: true,
  });
}
