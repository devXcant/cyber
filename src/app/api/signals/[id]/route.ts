import { NextResponse } from "next/server";
import { pickPlaybook, quoteFee } from "@/lib/playbooks";
import { getSignal, getSnapshot } from "@/lib/store";
import { requireSession } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const { id } = await ctx.params;
  const signal = getSignal(id);
  if (!signal) return NextResponse.json({ error: "not found" }, { status: 404 });
  const snap = getSnapshot();
  const watch = snap.watch.filter((w) => signal.matchedWatchIds.includes(w.id));
  const playbook = pickPlaybook(signal);
  return NextResponse.json({
    signal,
    watch,
    playbook,
    fee: quoteFee({ signal, ransomAskUsd: null }),
  });
}
