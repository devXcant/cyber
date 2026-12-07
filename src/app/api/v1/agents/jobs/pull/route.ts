import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { SCOPE_FOR_COMMAND, isCommandType } from "@cinder/protocol";
import { requireAgent } from "@/lib/server/agent-auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const text = await req.text();
  const agent = await requireAgent(req, text);
  if (!agent) return NextResponse.json({ error: "unauthorized agent" }, { status: 401 });
  const sql = db();
  const jobs = await sql<{
    id: string;
    case_id: string | null;
    incident_id: string | null;
    host_id: string | null;
    authorization_id: string | null;
    command_type: string;
    payload: unknown;
    grant_signature: string | null;
    grant_scopes: string[] | null;
  }[]>`
    SELECT
      j.id, j.case_id, j.incident_id, j.host_id, j.authorization_id,
      j.command_type, j.payload, g.signature AS grant_signature, g.scopes AS grant_scopes
    FROM agent_jobs j
    LEFT JOIN authorization_grants g ON g.id = j.authorization_id
    WHERE j.organization_id = ${agent.organizationId}
      AND j.agent_id = ${agent.agentId}
      AND j.status = ${"queued"}
    ORDER BY j.created_at ASC
    LIMIT 10
  `;
  if (jobs.length) {
    const ids = jobs.map((j) => j.id);
    await sql`
      UPDATE agent_jobs SET status = ${"dispatched"}
      WHERE id = ANY(${ids}::uuid[])
    `;
  }
  return NextResponse.json({
    items: jobs.map((job) => {
      const type = isCommandType(job.command_type) ? job.command_type : "GET_SYSTEM_INFO";
      return {
        commandId: job.id,
        caseId: job.case_id,
        incidentId: job.incident_id,
        hostId: job.host_id,
        authorizationId: job.authorization_id,
        timestamp: new Date().toISOString(),
        nonce: job.id,
        scope: SCOPE_FOR_COMMAND[type],
        signature: job.grant_signature ?? "",
        type,
        payload: job.payload,
      };
    }),
  });
}
