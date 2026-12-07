import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { evaluate } from "@cinder/policy";
import { SCOPE_FOR_COMMAND, isCommandType } from "@cinder/protocol";
import { audit, verifyGrant, type GrantPayload } from "@cinder/security";
import type { Scope } from "@cinder/types";
import { clientIp, requireWrite } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const sql = db();
  const items = await sql`
    SELECT
      j.id, j.command_type, j.status, j.payload, j.created_at,
      j.host_id, j.case_id, j.authorization_id,
      r.ok, r.output, r.created_at AS result_at
    FROM agent_jobs j
    LEFT JOIN LATERAL (
      SELECT ok, output, created_at FROM agent_results
      WHERE job_id = j.id
      ORDER BY created_at DESC
      LIMIT 1
    ) r ON true
    WHERE j.organization_id = ${auth.session.organizationId}
    ORDER BY j.created_at DESC
    LIMIT 80
  `;
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as {
    authorizationId?: string;
    commandType?: string;
    payload?: Record<string, unknown>;
  };
  if (!body.authorizationId || !body.commandType || !isCommandType(body.commandType)) {
    return NextResponse.json({ error: "authorizationId and valid commandType required" }, { status: 400 });
  }
  const sql = db();
  const grants = await sql<
    {
      id: string;
      organization_id: string;
      case_id: string | null;
      incident_id: string | null;
      host_id: string | null;
      approved_by: string | null;
      expires_at: Date | null;
      scopes: string[];
      nonce: string;
      status: string;
      signature: string | null;
      revoked_at: Date | null;
      kind: string;
      reason: string | null;
    }[]
  >`
    SELECT * FROM authorization_grants
    WHERE id = ${body.authorizationId} AND organization_id = ${auth.session.organizationId}
    LIMIT 1
  `;
  const grant = grants[0];
  if (!grant || !grant.case_id || !grant.incident_id || !grant.host_id || !grant.signature || !grant.expires_at || !grant.approved_by) {
    return NextResponse.json({ error: "grant not usable" }, { status: 403 });
  }
  const payload: GrantPayload = {
    id: grant.id,
    organizationId: grant.organization_id,
    caseId: grant.case_id,
    incidentId: grant.incident_id,
    hostId: grant.host_id,
    approvedBy: grant.approved_by,
    expiresAt: grant.expires_at.toISOString(),
    scopes: grant.scopes as Scope[],
    nonce: grant.nonce,
    kind: grant.kind === "emergency" ? "emergency" : "standard",
    reason: grant.reason ?? "",
  };
  if (!verifyGrant(payload, grant.signature)) {
    return NextResponse.json({ error: "grant signature invalid" }, { status: 403 });
  }
  const scope = SCOPE_FOR_COMMAND[body.commandType];
  const decision = evaluate({
    organizationId: auth.session.organizationId,
    caseId: grant.case_id,
    incidentId: grant.incident_id,
    hostId: grant.host_id,
    authorizationId: grant.id,
    grantStatus: grant.status,
    grantExpiresAt: grant.expires_at,
    grantRevokedAt: grant.revoked_at,
    grantOrgId: grant.organization_id,
    grantHostId: grant.host_id,
    grantScopes: grant.scopes,
    grantKind: grant.kind,
    requestedScope: scope,
  });
  await audit({
    session: auth.session,
    action: decision.allow ? "policy.allow" : "policy.deny",
    entityType: "authorization_grant",
    entityId: grant.id,
    ip: clientIp(req),
    after: { commandType: body.commandType, reason: decision.reason },
  });
  if (!decision.allow) {
    return NextResponse.json({ error: decision.reason }, { status: 403 });
  }
  const hosts = await sql<{ agent_id: string | null }[]>`
    SELECT agent_id FROM hosts WHERE id = ${grant.host_id}
  `;
  const rows = await sql`
    INSERT INTO agent_jobs (
      organization_id, agent_id, host_id, case_id, incident_id, authorization_id,
      command_type, payload, status
    ) VALUES (
      ${auth.session.organizationId}, ${hosts[0]?.agent_id ?? null}, ${grant.host_id},
      ${grant.case_id}, ${grant.incident_id}, ${grant.id},
      ${body.commandType}, ${JSON.stringify(body.payload ?? {})}::jsonb, ${"queued"}
    )
    RETURNING *
  `;
  await audit({
    session: auth.session,
    action: "job.enqueue",
    entityType: "agent_job",
    entityId: rows[0]?.id,
    ip: clientIp(req),
    after: { commandType: body.commandType },
  });
  return NextResponse.json(rows[0], { status: 201 });
}
