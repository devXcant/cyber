import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { evaluate } from "@cinder/policy";
import { SCOPE_FOR_COMMAND, isCommandType } from "@cinder/protocol";
import { audit, verifyGrant, type GrantPayload } from "@cinder/security";
import type { Scope } from "@cinder/types";
import { clientIp, requireWrite } from "@/lib/server/guard";
import { rollbackPlan } from "@/lib/server/rollback";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const { id } = await ctx.params;
  const sql = db();
  const actions = await sql<
    {
      id: string;
      organization_id: string;
      case_id: string | null;
      incident_id: string | null;
      host_id: string | null;
      authorization_id: string | null;
      command_type: string;
      previous_state: unknown;
      rollback_status: string | null;
      reverts_action_id: string | null;
    }[]
  >`
    SELECT * FROM actions
    WHERE id = ${id} AND organization_id = ${auth.session.organizationId}
    LIMIT 1
  `;
  const action = actions[0];
  if (!action) return NextResponse.json({ error: "action not found" }, { status: 404 });
  if (action.rollback_status === "reverted") {
    return NextResponse.json({ error: "already reverted — revert the revert commit if you need it back" }, { status: 409 });
  }
  const plan = rollbackPlan(action.command_type, action.previous_state);
  if (!plan.reversible || !plan.inverse) {
    return NextResponse.json({ error: plan.reason }, { status: 400 });
  }
  if (!action.authorization_id) {
    return NextResponse.json({ error: "action has no grant to authorize the revert" }, { status: 403 });
  }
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
    WHERE id = ${action.authorization_id} AND organization_id = ${auth.session.organizationId}
    LIMIT 1
  `;
  const grant = grants[0];
  if (!grant || !grant.case_id || !grant.incident_id || !grant.host_id || !grant.signature || !grant.expires_at || !grant.approved_by) {
    return NextResponse.json({ error: "grant not usable for revert" }, { status: 403 });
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
  if (!isCommandType(plan.inverse)) {
    return NextResponse.json({ error: "inverse command invalid" }, { status: 400 });
  }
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
    requestedScope: SCOPE_FOR_COMMAND[plan.inverse],
  });
  if (!decision.allow) {
    return NextResponse.json({ error: decision.reason }, { status: 403 });
  }
  const hosts = await sql<{ agent_id: string | null }[]>`
    SELECT agent_id FROM hosts WHERE id = ${grant.host_id}
  `;
  const jobs = await sql`
    INSERT INTO agent_jobs (
      organization_id, agent_id, host_id, case_id, incident_id, authorization_id,
      command_type, payload, status
    ) VALUES (
      ${auth.session.organizationId}, ${hosts[0]?.agent_id ?? null}, ${grant.host_id},
      ${grant.case_id}, ${grant.incident_id}, ${grant.id},
      ${plan.inverse}, ${JSON.stringify({ ...plan.payload, revertsActionId: action.id })}::jsonb,
      ${"queued"}
    )
    RETURNING *
  `;
  await sql`
    UPDATE actions SET rollback_status = ${"revert_queued"} WHERE id = ${action.id}
  `;
  await audit({
    session: auth.session,
    action: "action.revert",
    entityType: "action",
    entityId: action.id,
    ip: clientIp(req),
    after: { jobId: jobs[0]?.id, inverse: plan.inverse },
  });
  return NextResponse.json({ job: jobs[0], reverts: action.id, inverse: plan.inverse }, { status: 201 });
}
