import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { QUEUES, enqueue } from "@cinder/queue";
import { audit } from "@cinder/security";
import { requireAgent } from "@/lib/server/agent-auth";
import { recordAction } from "@/lib/server/rollback";
import { verifyAction } from "@/lib/server/verify";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const text = await req.text();
  const agent = await requireAgent(req, text);
  if (!agent) return NextResponse.json({ error: "unauthorized agent" }, { status: 401 });
  const { id } = await ctx.params;
  const body = JSON.parse(text || "{}") as {
    ok?: boolean;
    output?: unknown;
    previousState?: unknown;
  };
  const sql = db();
  const jobs = await sql<
    {
      id: string;
      organization_id: string;
      case_id: string | null;
      incident_id: string | null;
      host_id: string | null;
      authorization_id: string | null;
      command_type: string;
      payload: Record<string, unknown> | null;
    }[]
  >`
    SELECT id, organization_id, case_id, incident_id, host_id, authorization_id, command_type, payload
    FROM agent_jobs
    WHERE id = ${id} AND organization_id = ${agent.organizationId} AND agent_id = ${agent.agentId}
    LIMIT 1
  `;
  const job = jobs[0];
  if (!job) return NextResponse.json({ error: "job not found" }, { status: 404 });
  await sql`
    UPDATE agent_jobs SET status = ${body.ok ? "done" : "failed"} WHERE id = ${id}
  `;
  await sql`
    INSERT INTO agent_results (job_id, organization_id, ok, output)
    VALUES (${id}, ${agent.organizationId}, ${Boolean(body.ok)}, ${JSON.stringify(body.output ?? {})}::jsonb)
  `;
  const payload = job.payload ?? {};
  const previousState = body.previousState ?? payload.previousState ?? payload.restore ?? null;
  const reverts = typeof payload.revertsActionId === "string" ? payload.revertsActionId : null;
  const commit = await recordAction({
    organizationId: job.organization_id,
    caseId: job.case_id,
    incidentId: job.incident_id,
    hostId: job.host_id,
    authorizationId: job.authorization_id,
    jobId: job.id,
    commandType: job.command_type,
    previousState,
    requestedState: payload,
    result: body.output ?? { ok: body.ok },
    revertsActionId: reverts,
  });
  if (reverts) {
    await sql`
      UPDATE actions SET rollback_status = ${"reverted"} WHERE id = ${reverts}
    `;
  }
  const queued = await enqueue(QUEUES.verify, { actionId: commit.id, organizationId: job.organization_id });
  if (!queued) {
    await verifyAction(commit.id, job.organization_id);
  }
  await audit({
    actorType: "agent",
    action: body.ok ? "agent.job.done" : "agent.job.failed",
    entityType: "action",
    entityId: commit.id,
    after: { jobId: id, commitHash: commit.commit_hash, reverts },
  });
  return NextResponse.json({ ok: true, actionId: commit.id, commitHash: commit.commit_hash });
}
