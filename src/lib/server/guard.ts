import { NextResponse } from "next/server";
import { canAdmin, canOwner, canSeeLab, canWrite } from "@cinder/auth";
import { isLab } from "@cinder/config";
import type { SessionContext } from "@cinder/types";
import { currentSession } from "./session";

export async function requireSession(): Promise<
  { session: SessionContext; error?: undefined } | { session?: undefined; error: NextResponse }
> {
  try {
    const session = await currentSession();
    if (!session) {
      return { error: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
    }
    return { session };
  } catch (err) {
    const message = err instanceof Error ? err.message : "unauthorized";
    return { error: NextResponse.json({ error: message }, { status: 401 }) };
  }
}

export async function requireWrite() {
  const auth = await requireSession();
  if (auth.error) return auth;
  if (!canWrite(auth.session.role)) {
    return { error: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  }
  return auth;
}

export async function requireAdmin() {
  const auth = await requireSession();
  if (auth.error) return auth;
  if (!canAdmin(auth.session.role)) {
    return { error: NextResponse.json({ error: "forbidden" }, { status: 403 }) };
  }
  return auth;
}

export async function requireLab() {
  const auth = await requireSession();
  if (auth.error) return auth;
  if (!isLab() || !canSeeLab(auth.session.role)) {
    return { error: NextResponse.json({ error: "lab disabled" }, { status: 403 }) };
  }
  return auth;
}

export async function requireOwner() {
  const auth = await requireSession();
  if (auth.error) return auth;
  if (!canOwner(auth.session.role)) {
    return { error: NextResponse.json({ error: "owner required" }, { status: 403 }) };
  }
  return auth;
}

export function clientIp(req: Request): string | null {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;
}
