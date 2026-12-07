import { cookies } from "next/headers";
import { createSession, readSession, revokeSession } from "@cinder/auth";
import type { SessionContext } from "@cinder/types";

export const COOKIE = "cinder_session";

export async function currentSession(): Promise<SessionContext | null> {
  const jar = await cookies();
  return readSession(jar.get(COOKIE)?.value);
}

export async function startSession(userId: string): Promise<void> {
  const { token, expiresAt } = await createSession(userId);
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await revokeSession(token);
  jar.delete(COOKIE);
}
