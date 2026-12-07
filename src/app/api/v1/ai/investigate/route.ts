import { NextResponse } from "next/server";
import { audit } from "@cinder/security";
import { QUEUES, enqueue } from "@cinder/queue";
import { clientIp, requireWrite } from "@/lib/server/guard";
import { runInvestigation } from "@/lib/server/investigate";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as { incidentId?: string; async?: boolean };
  if (!body.incidentId) {
    return NextResponse.json({ error: "incidentId required" }, { status: 400 });
  }
  if (body.async) {
    const queued = await enqueue(QUEUES.ai, {
      organizationId: auth.session.organizationId,
      incidentId: body.incidentId,
    });
    if (queued) {
      await audit({
        session: auth.session,
        action: "ai.investigate.enqueue",
        entityType: "incident",
        entityId: body.incidentId,
        ip: clientIp(req),
      });
      return NextResponse.json({ queued: true, via: "bullmq" });
    }
  }
  const result = await runInvestigation({
    organizationId: auth.session.organizationId,
    incidentId: body.incidentId,
  });
  await audit({
    session: auth.session,
    action: result.status === "completed" ? "ai.investigate" : "ai.investigate.fail",
    entityType: "ai_run",
    entityId: result.runId,
    ip: clientIp(req),
    after: { status: result.status, error: result.error ?? null },
  });
  if (result.status === "failed") {
    return NextResponse.json(
      { error: result.error ?? "investigate failed", run: result },
      { status: 502 },
    );
  }
  return NextResponse.json(result);
}
