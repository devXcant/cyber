import { NextResponse } from "next/server";
import { ingestAll, ingestOne } from "@/lib/ingest";
import { ALL_SOURCES } from "@/lib/sources";
import type { SourceId } from "@/lib/types";
import { requireWrite } from "@/lib/server/guard";
import { QUEUES, enqueue } from "@cinder/queue";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as {
    force?: boolean;
    source?: string;
    inline?: boolean;
  };
  if (body.source && !ALL_SOURCES.includes(body.source as SourceId)) {
    return NextResponse.json({ error: "unknown source" }, { status: 400 });
  }
  if (!body.inline) {
    const queued = await enqueue(QUEUES.ingest, {
      force: Boolean(body.force),
      source: body.source ?? null,
    });
    if (queued) {
      return NextResponse.json({ queued: true, via: "bullmq" });
    }
  }
  if (body.source) {
    const run = await ingestOne(body.source as SourceId);
    return NextResponse.json(run);
  }
  const run = await ingestAll(Boolean(body.force));
  return NextResponse.json(run);
}
