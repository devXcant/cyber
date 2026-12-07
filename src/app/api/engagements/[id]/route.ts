import { NextResponse } from "next/server";
import { PLAYBOOKS, quoteFee } from "@/lib/playbooks";
import { getEngagement, getSignal, getSnapshot, patchEngagement } from "@/lib/store";
import type { AuthState, EngageStatus, EngagementStep, StepStatus } from "@/lib/types";
import { requireSession, requireWrite } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const { id } = await ctx.params;
  const engagement = getEngagement(id);
  if (!engagement) return NextResponse.json({ error: "not found" }, { status: 404 });
  const snap = getSnapshot();
  const signals = snap.signals.filter((s) => engagement.signalIds.includes(s.id));
  const playbook = PLAYBOOKS.find((p) => p.id === engagement.playbookId) ?? null;
  return NextResponse.json({ engagement, signals, playbook });
}

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const { id } = await ctx.params;
  const current = getEngagement(id);
  if (!current) return NextResponse.json({ error: "not found" }, { status: 404 });
  const body = (await req.json()) as {
    authorization?: AuthState;
    status?: EngageStatus;
    notes?: string;
    ransomAskUsd?: number | null;
    stepId?: string;
    stepStatus?: StepStatus;
  };

  let steps: EngagementStep[] = current.steps;
  if (body.stepId && body.stepStatus) {
    steps = current.steps.map((s) =>
      s.id === body.stepId ? { ...s, status: body.stepStatus as StepStatus } : s,
    );
  }

  let authorization = body.authorization ?? current.authorization;
  let status = body.status ?? current.status;
  if (body.authorization === "signed" && current.authorization === "pending") {
    authorization = "signed";
    status = "active";
    steps = steps.map((s, i) => (i === 0 && s.status === "pending" ? { ...s, status: "running" } : s));
  }

  const signal = current.signalIds[0] ? getSignal(current.signalIds[0]) ?? null : null;
  const ransomAskUsd =
    body.ransomAskUsd === undefined ? current.ransomAskUsd : body.ransomAskUsd;

  const item = await patchEngagement(id, {
    authorization,
    status,
    notes: body.notes ?? current.notes,
    ransomAskUsd,
    steps,
    cinderFeeUsd: quoteFee({ signal, ransomAskUsd }),
  });
  return NextResponse.json(item);
}
