import { NextResponse } from "next/server";
import { getSnapshot } from "@/lib/store";
import type { Severity, SignalKind, SourceId } from "@/lib/types";
import { requireSession } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").toLowerCase();
  const kind = url.searchParams.get("kind") as SignalKind | null;
  const severity = url.searchParams.get("severity") as Severity | null;
  const source = url.searchParams.get("source") as SourceId | null;
  const watch = url.searchParams.get("watch") === "1";
  const limit = Math.min(Number(url.searchParams.get("limit") ?? "80") || 80, 200);

  const signals = getSnapshot().signals.filter((s) => {
    if (kind && s.kind !== kind) return false;
    if (severity && s.severity !== severity) return false;
    if (source && s.source !== source) return false;
    if (watch && s.matchedWatchIds.length === 0) return false;
    if (!q) return true;
    const blob = `${s.title} ${s.summary} ${s.cves.join(" ")} ${s.vendor} ${s.product}`.toLowerCase();
    return blob.includes(q);
  });

  return NextResponse.json({
    total: signals.length,
    items: signals.slice(0, limit),
  });
}
