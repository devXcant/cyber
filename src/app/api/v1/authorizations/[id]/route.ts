import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { audit, signGrant, type GrantPayload } from "@cinder/security";
import type { Scope } from "@cinder/types";
import { SCOPES } from "@cinder/types";
import { canOwner } from "@cinder/auth";
import { EMERGENCY_MAX_MINUTES, EMERGENCY_SCOPES } from "@cinder/types";
import { clientIp, requireAdmin } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

async function loadGrant(orgId: string, id: string) {
  const sql = db();
  const rows = await sql<
    {
      id: string;
      organization_id: string;
      case_id: string | null;
      incident_id: string | null;
      host_id: string | null;
      status: string;
      scopes: string[];
      nonce: string;
      expires_at: Date | null;
      signature: string | null;
      revoked_at: Date | null;
      kind: string;
      reason: string | null;
    }[]
  >`
    SELECT * FROM authorization_grants
    WHERE organization_id = ${orgId} AND id = ${id}
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const { id } = await ctx.params;
  const grant = await loadGrant(auth.session.organizationId, id);
  if (!grant) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(grant);
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as {
    decision?: "ALLOW" | "DENY" | "REVOKE";
    scopes?: string[];
    hours?: number;
  };
  const grant = await loadGrant(auth.session.organizationId, id);
  if (!grant) return NextResponse.json({ error: "not found" }, { status: 404 });
  const sql = db();

  if (body.decision === "REVOKE") {
    if (grant.status === "REVOKED") {
      return NextResponse.json({ error: "already revoked" }, { status: 400 });
    }
    const rows = await sql`
      UPDATE authorization_grants
      SET status = ${"REVOKED"}, revoked_at = now()
      WHERE id = ${grant.id}
      RETURNING *
    `;
    await audit({
      session: auth.session,
      action: "authorization.revoke",
      entityType: "authorization_grant",
      entityId: grant.id,
      ip: clientIp(req),
      before: grant,
      after: rows[0],
    });
    return NextResponse.json(rows[0]);
  }

  if (body.decision === "DENY") {
    if (grant.status !== "PENDING") {
      return NextResponse.json({ error: "only pending grants can be denied" }, { status: 400 });
    }
    const rows = await sql`
      UPDATE authorization_grants SET status = ${"DENIED"} WHERE id = ${grant.id} RETURNING *
    `;
    await audit({
      session: auth.session,
      action: "authorization.deny",
      entityType: "authorization_grant",
      entityId: grant.id,
      ip: clientIp(req),
      after: rows[0],
    });
    return NextResponse.json(rows[0]);
  }

  if (body.decision !== "ALLOW") {
    return NextResponse.json({ error: "decision must be ALLOW, DENY, or REVOKE" }, { status: 400 });
  }
  if (grant.status !== "PENDING") {
    return NextResponse.json({ error: "only pending grants can be approved" }, { status: 400 });
  }
  if (grant.kind === "emergency" && !canOwner(auth.session.role)) {
    return NextResponse.json({ error: "emergency grants require the organization owner" }, { status: 403 });
  }
  const scopes = (body.scopes ?? grant.scopes) as Scope[];
  if (scopes.some((s) => !(SCOPES as readonly string[]).includes(s))) {
    return NextResponse.json({ error: "invalid scope" }, { status: 400 });
  }
  if (grant.kind === "emergency" && scopes.some((s) => !(EMERGENCY_SCOPES as readonly string[]).includes(s))) {
    return NextResponse.json({ error: "emergency grant cannot be widened" }, { status: 400 });
  }
  if (!grant.case_id || !grant.incident_id || !grant.host_id || !grant.expires_at) {
    return NextResponse.json({ error: "grant is missing required bindings" }, { status: 400 });
  }
  let expiresAt = grant.expires_at;
  if (body.hours) {
    expiresAt = new Date(Date.now() + body.hours * 60 * 60 * 1000);
  }
  if (grant.kind === "emergency") {
    const cap = new Date(Date.now() + EMERGENCY_MAX_MINUTES * 60 * 1000);
    if (expiresAt.getTime() > cap.getTime()) expiresAt = cap;
  }
  const payload: GrantPayload = {
    id: grant.id,
    organizationId: grant.organization_id,
    caseId: grant.case_id,
    incidentId: grant.incident_id,
    hostId: grant.host_id,
    approvedBy: auth.session.userId,
    expiresAt: expiresAt.toISOString(),
    scopes,
    nonce: grant.nonce,
    kind: grant.kind === "emergency" ? "emergency" : "standard",
    reason: grant.reason ?? "",
  };
  const signature = signGrant(payload);
  const rows = await sql`
    UPDATE authorization_grants SET
      status = ${"ACTIVE"},
      approved_by = ${auth.session.userId},
      approved_at = now(),
      expires_at = ${expiresAt},
      scopes = ${scopes},
      signature = ${signature}
    WHERE id = ${grant.id}
    RETURNING *
  `;
  await audit({
    session: auth.session,
    action: "authorization.approve",
    entityType: "authorization_grant",
    entityId: grant.id,
    ip: clientIp(req),
    after: { scopes, expiresAt, kind: grant.kind },
  });
  return NextResponse.json(rows[0]);
}
