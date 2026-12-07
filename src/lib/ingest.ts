import { applyMatches } from "./correlate";
import { makeId } from "./id";
import { addRun, lastRun, updateRun, upsertSignals } from "./store";
import { ALL_SOURCES, runSource } from "./sources";
import type { IngestRun, SourceId } from "./types";
import { defaultOrgId, persistSignals, recordSourceHealth, sourceBlocked } from "./intel-persist";

let ingestLock: Promise<IngestRun> | null = null;

export async function ingestAll(force = false): Promise<IngestRun> {
  if (ingestLock) return ingestLock;
  const prev = lastRun();
  if (!force && prev?.finishedAt) {
    const age = Date.now() - Date.parse(prev.finishedAt);
    if (age < 90_000 && prev.status === "done") return prev;
  }

  const run: IngestRun = {
    id: makeId("RUN"),
    startedAt: new Date().toISOString(),
    finishedAt: null,
    status: "scanning",
    sourceStats: {},
  };
  await addRun(run);

  ingestLock = (async () => {
    try {
      await updateRun(run.id, { status: "running" });
      const stats = { ...run.sourceStats };
      const queue = [...ALL_SOURCES];
      const workers = Array.from({ length: 3 }, async () => {
        while (queue.length) {
          const source = queue.shift();
          if (!source) return;
          if (await sourceBlocked(source)) {
            stats[source] = { fetched: 0, created: 0, error: "backoff" };
            continue;
          }
          try {
            const batch = await runSource(source);
            const { created } = await upsertSignals(batch, (watch, signal) =>
              applyMatches(signal, watch),
            );
            const orgId = await defaultOrgId();
            await persistSignals(orgId, batch);
            await recordSourceHealth({ source, fetched: batch.length, created });
            stats[source] = { fetched: batch.length, created };
          } catch (err) {
            const message = err instanceof Error ? err.message : "fetch failed";
            await recordSourceHealth({ source, fetched: 0, created: 0, error: message });
            stats[source] = { fetched: 0, created: 0, error: message };
          }
          await updateRun(run.id, { sourceStats: { ...stats }, status: "running" });
        }
      });
      await Promise.all(workers);
      await updateRun(run.id, { status: "compiling" });
      const done: IngestRun = {
        ...run,
        sourceStats: stats,
        status: "done",
        finishedAt: new Date().toISOString(),
      };
      await updateRun(run.id, done);
      return { ...done };
    } catch (err) {
      const message = err instanceof Error ? err.message : "ingest failed";
      const failed: Partial<IngestRun> = {
        status: "failed",
        finishedAt: new Date().toISOString(),
        sourceStats: { system: { fetched: 0, created: 0, error: message } },
      };
      const updated = await updateRun(run.id, failed);
      return updated ?? { ...run, ...failed, finishedAt: new Date().toISOString() };
    } finally {
      ingestLock = null;
    }
  })();

  return ingestLock;
}

export async function ingestOne(source: SourceId): Promise<IngestRun> {
  const run: IngestRun = {
    id: makeId("RUN"),
    startedAt: new Date().toISOString(),
    finishedAt: null,
    status: "scanning",
    sourceStats: {},
  };
  await addRun(run);
  try {
    await updateRun(run.id, { status: "running" });
    const batch = await runSource(source);
    const { created } = await upsertSignals(batch, (watch, signal) =>
      applyMatches(signal, watch),
    );
    const orgId = await defaultOrgId();
    await persistSignals(orgId, batch);
    await recordSourceHealth({ source, fetched: batch.length, created });
    const done: IngestRun = {
      ...run,
      status: "done",
      finishedAt: new Date().toISOString(),
      sourceStats: { [source]: { fetched: batch.length, created } },
    };
    await updateRun(run.id, done);
    return done;
  } catch (err) {
    const message = err instanceof Error ? err.message : "fetch failed";
    await recordSourceHealth({ source, fetched: 0, created: 0, error: message });
    const failed: IngestRun = {
      ...run,
      status: "failed",
      finishedAt: new Date().toISOString(),
      sourceStats: { [source]: { fetched: 0, created: 0, error: message } },
    };
    await updateRun(run.id, failed);
    return failed;
  }
}
