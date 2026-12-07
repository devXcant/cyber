import { getSnapshot, lastRun } from "./store";
import type { Pulse } from "./types";

export function buildPulse(): Pulse {
  const snap = getSnapshot();
  const now = new Date();
  const day = now.getTime() - 24 * 60 * 60 * 1000;
  const run = lastRun();
  const last24h = snap.signals.filter((s) => Date.parse(s.publishedAt) >= day).length;
  const watchHits = snap.signals.filter((s) => s.matchedWatchIds.length > 0).length;
  return {
    now: now.toISOString(),
    lastRun: run,
    totals: {
      signals: snap.signals.length,
      last24h,
      kev: snap.signals.filter((s) => s.source === "cisa-kev").length,
      watchHits,
      openEngagements: snap.engagements.filter(
        (e) => e.status === "draft" || e.status === "active" || e.status === "contained",
      ).length,
    },
    ingest: {
      scanning: run?.status === "scanning",
      running: run?.status === "running",
      compiling: run?.status === "compiling",
    },
  };
}
