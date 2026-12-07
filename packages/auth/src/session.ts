import { createHash, randomBytes } from "node:crypto";
import { db } from "@cinder/db";
import type { Role, SessionContext } from "@cinder/types";
import { isRole } from "@cinder/types";

const DAY = 7 * 24 * 60 * 60 * 1000;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newToken(): string {
  return randomBytes(32).toString("hex");
}

export async function createSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + DAY);
  const sql = db();
  await sql`
    INSERT INTO sessions (user_id, token_hash, expires_at)
    VALUES (${userId}, ${hashToken(token)}, ${expiresAt})
  `;
  return { token, expiresAt };
}

export async function revokeSession(token: string): Promise<void> {
  const sql = db();
  await sql`
    UPDATE sessions SET revoked_at = now()
    WHERE token_hash = ${hashToken(token)} AND revoked_at IS NULL
  `;
}

export async function readSession(token: string | undefined): Promise<SessionContext | null> {
  if (!token) return null;
  const sql = db();
  const rows = await sql<
    {
      user_id: string;
      email: string;
      name: string;
      disabled_at: Date | null;
      organization_id: string;
      organization_name: string;
      organization_slug: string;
      role_id: string;
    }[]
  >`
    SELECT
      u.id AS user_id,
      u.email::text AS email,
      u.name,
      u.disabled_at,
      o.id AS organization_id,
      o.name AS organization_name,
      o.slug AS organization_slug,
      m.role_id
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    JOIN memberships m ON m.user_id = u.id
    JOIN organizations o ON o.id = m.organization_id
    WHERE s.token_hash = ${hashToken(token)}
      AND s.revoked_at IS NULL
      AND s.expires_at > now()
    ORDER BY m.created_at ASC
    LIMIT 1
  `;
  const row = rows[0];
  if (!row || row.disabled_at) return null;
  if (!isRole(row.role_id)) return null;
  return {
    userId: row.user_id,
    email: row.email,
    name: row.name,
    organizationId: row.organization_id,
    organizationName: row.organization_name,
    organizationSlug: row.organization_slug,
    role: row.role_id as Role,
  };
}
