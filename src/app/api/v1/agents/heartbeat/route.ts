import { NextResponse } from "next/server";
import { db } from "@cinder/db";
import { requireAgent } from "@/lib/server/agent-auth";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const text = await req.text();
  const agent = await requireAgent(req, text);
  if (!agent) return NextResponse.json({ error: "unauthorized agent" }, { status: 401 });
  const body = JSON.parse(text || "{}") as { agentId?: string };
  if (body.agentId && body.agentId !== agent.agentId) {
    return NextResponse.json({ error: "agent mismatch" }, { status: 403 });
  }
  const sql = db();
  await sql`
    UPDATE agents SET last_heartbeat_at = now() WHERE id = ${agent.agentId}
  `;
  if (agent.hostId) {
    await sql`
      UPDATE hosts SET last_seen_at = now(), status = ${"online"} WHERE id = ${agent.hostId}
    `;
  }
  return NextResponse.json({ ok: true, agentId: agent.agentId });
}
