import { NextResponse } from "next/server";
import { audit } from "@cinder/security";
import { currentSession, endSession } from "@/lib/server/session";

export const dynamic = "force-dynamic";

export async function POST() {
  const session = await currentSession();
  await endSession();
  if (session) {
    await audit({
      session,
      action: "auth.logout",
      entityType: "user",
      entityId: session.userId,
    });
  }
  return NextResponse.json({ ok: true });
}
