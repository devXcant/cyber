import { NextResponse } from "next/server";
import { hashPassword } from "@cinder/auth";
import { db, displayId, slugify } from "@cinder/db";
import { audit } from "@cinder/security";
import { startSession } from "@/lib/server/session";
import { clientIp } from "@/lib/server/guard";
import { rateLimit } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
    name?: string;
    organization?: string;
  };
  const email = body.email?.trim().toLowerCase();
  const password = body.password ?? "";
  const name = body.name?.trim() || "Owner";
  const organization = body.organization?.trim();
  if (!email || password.length < 8 || !organization) {
    return NextResponse.json(
      { error: "email, organization, and password (8+) required" },
      { status: 400 },
    );
  }
  const ip = clientIp(req) ?? "unknown";
  const allowed = await rateLimit(`register:${ip}`, 5, 3600);
  if (!allowed) {
    return NextResponse.json({ error: "too many attempts" }, { status: 429 });
  }
  const sql = db();
  const taken = await sql`SELECT 1 FROM users WHERE email = ${email}`;
  if (taken.length) {
    return NextResponse.json({ error: "email already registered" }, { status: 409 });
  }
  const passwordHash = await hashPassword(password);
  const orgRows = await sql<{ id: string }[]>`
    INSERT INTO organizations (display_id, name, slug)
    VALUES (${displayId("ORG")}, ${organization}, ${slugify(organization)})
    RETURNING id
  `;
  const orgId = orgRows[0]?.id;
  if (!orgId) throw new Error("org create failed");
  const userRows = await sql<{ id: string }[]>`
    INSERT INTO users (email, password_hash, name)
    VALUES (${email}, ${passwordHash}, ${name})
    RETURNING id
  `;
  const userId = userRows[0]?.id;
  if (!userId) throw new Error("user create failed");
  await sql`
    INSERT INTO memberships (organization_id, user_id, role_id)
    VALUES (${orgId}, ${userId}, ${"owner"})
  `;
  const created = { userId, orgId };
  await startSession(created.userId);
  await audit({
    actorType: "user",
    action: "auth.register",
    entityType: "organization",
    entityId: created.orgId,
    ip: clientIp(req),
    after: { email, organization },
  });
  return NextResponse.json({ ok: true }, { status: 201 });
}
