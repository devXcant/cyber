import { db } from "@cinder/db";
import { requireSession } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const encoder = new TextEncoder();
  const org = auth.session.organizationId;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (payload: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };
      send({ type: "hello", organizationId: org });
      const tick = async () => {
        const sql = db();
        const audit = await sql`
          SELECT id, action, entity_type, created_at
          FROM audit_events
          WHERE organization_id = ${org}
          ORDER BY created_at DESC
          LIMIT 8
        `;
        const jobs = await sql`
          SELECT id, status, command_type, created_at
          FROM agent_jobs
          WHERE organization_id = ${org}
          ORDER BY created_at DESC
          LIMIT 8
        `;
        send({ type: "tick", audit, jobs, at: new Date().toISOString() });
      };
      await tick();
      const timer = setInterval(() => {
        tick().catch(() => undefined);
      }, 4000);
      req.signal.addEventListener("abort", () => {
        clearInterval(timer);
        controller.close();
      });
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
      connection: "keep-alive",
    },
  });
}
