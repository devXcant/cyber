import { NextResponse } from "next/server";
import { verifyPassword } from "@cinder/auth";
import { db } from "@cinder/db";
import { audit } from "@cinder/security";
import { startSession } from "@/lib/server/session";
import { clientIp } from "@/lib/server/guard";
import { rateLimit } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { email?: string; password?: string };
  const email = body.email?.trim().toLowerCase();
  const password = body.password ?? "";
  if (!email || !password) {
    return NextResponse.json({ error: "email and password required" }, { status: 400 });
  }
  const ip = clientIp(req) ?? "unknown";
  const allowed = await rateLimit(`login:${ip}:${email}`, 8, 300);
  if (!allowed) {
    return NextResponse.json({ error: "too many attempts" }, { status: 429 });
  }
  const sql = db();
  const rows = await sql<{ id: string; password_hash: string; disabled_at: Date | null }[]>`
    SELECT id, password_hash, disabled_at FROM users WHERE email = ${email}
  `;
  const user = rows[0];
  if (!user || user.disabled_at || !(await verifyPassword(password, user.password_hash))) {
    return NextResponse.json({ error: "invalid credentials" }, { status: 401 });
  }
  await startSession(user.id);
  await audit({
    actorType: "user",
    action: "auth.login",
    entityType: "user",
    entityId: user.id,
    ip: clientIp(req),
    userAgent: req.headers.get("user-agent"),
  });
  return NextResponse.json({ ok: true });
}
