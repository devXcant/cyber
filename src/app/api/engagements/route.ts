import { NextResponse } from "next/server";
import { makeId } from "@/lib/id";
import { pickPlaybook, quoteFee } from "@/lib/playbooks";
import { addEngagement, getEngagements, getSignal } from "@/lib/store";
import type { Engagement } from "@/lib/types";
import { requireSession, requireWrite } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  return NextResponse.json({ items: getEngagements() });
}

export async function POST(req: Request) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const body = (await req.json()) as {
    client?: string;
    sector?: string;
    signalId?: string;
    ransomAskUsd?: number | null;
    authorized?: boolean;
    notes?: string;
  };
  if (!body.client?.trim()) {
    return NextResponse.json({ error: "client required" }, { status: 400 });
  }
  const signal = body.signalId ? getSignal(body.signalId) ?? null : null;
  const playbook = pickPlaybook(signal);
  const now = new Date().toISOString();
  const item: Engagement = {
    id: makeId("ENG"),
    client: body.client.trim(),
    sector: body.sector?.trim() ?? "",
    authorization: body.authorized ? "signed" : "pending",
    status: body.authorized ? "active" : "draft",
    signalIds: signal ? [signal.id] : [],
    playbookId: playbook.id,
    steps: playbook.steps.map((step, i) => ({
      id: `st-${i + 1}`,
      title: step.title,
      detail: step.detail,
      status: i === 0 && body.authorized ? "running" : "pending",
    })),
    notes: body.notes?.trim() ?? "",
    ransomAskUsd: typeof body.ransomAskUsd === "number" ? body.ransomAskUsd : null,
    cinderFeeUsd: quoteFee({
      signal,
      ransomAskUsd: typeof body.ransomAskUsd === "number" ? body.ransomAskUsd : null,
    }),
    createdAt: now,
    updatedAt: now,
  };
  await addEngagement(item);
  return NextResponse.json(item, { status: 201 });
}
