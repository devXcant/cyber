import fs from "node:fs";
import path from "node:path";
import type { Engagement, IngestRun, Signal, StoreShape, WatchItem } from "./types";
import { seedWatch } from "./watch-seed";

const FILE = path.join(process.cwd(), "data", "cinder.json");
const MAX_SIGNALS = 900;
const MAX_RUNS = 48;

let cache: StoreShape | null = null;
let queue: Promise<void> = Promise.resolve();

function empty(): StoreShape {
  return {
    signals: [],
    watch: seedWatch(),
    engagements: [],
    runs: [],
  };
}

function readDisk(): StoreShape {
  try {
    const raw = fs.readFileSync(FILE, "utf8");
    const parsed = JSON.parse(raw) as StoreShape;
    if (!parsed.signals || !parsed.watch || !parsed.engagements || !parsed.runs) {
      return empty();
    }
    if (parsed.watch.length === 0) parsed.watch = seedWatch();
    return parsed;
  } catch {
    return empty();
  }
}

function writeDisk(db: StoreShape) {
  const dir = path.dirname(FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = `${FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, FILE);
}

export function load(): StoreShape {
  if (!cache) cache = readDisk();
  return cache;
}

function commit(next: StoreShape) {
  next.signals = next.signals
    .slice()
    .sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1))
    .slice(0, MAX_SIGNALS);
  next.runs = next.runs
    .slice()
    .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))
    .slice(0, MAX_RUNS);
  cache = next;
  writeDisk(next);
}

async function mutateAsync<T>(fn: (db: StoreShape) => T): Promise<T> {
  const run = queue.then(() => {
    const db = load();
    const result = fn(db);
    commit(db);
    return result;
  });
  queue = run.then(() => undefined);
  return run;
}

export function getSnapshot(): StoreShape {
  const db = load();
  return {
    signals: db.signals,
    watch: db.watch,
    engagements: db.engagements,
    runs: db.runs,
  };
}

export async function upsertSignals(
  incoming: Signal[],
  watchUpdater: (watch: WatchItem[], signal: Signal) => { signal: Signal; watch: WatchItem[] },
): Promise<{ created: number; ids: string[] }> {
  return mutateAsync((db) => {
    const keys = new Set(db.signals.map((s) => s.rawKey));
    const ids: string[] = [];
    let created = 0;
    for (const raw of incoming) {
      if (keys.has(raw.rawKey)) continue;
      const applied = watchUpdater(db.watch, raw);
      db.watch = applied.watch;
      db.signals.unshift(applied.signal);
      keys.add(raw.rawKey);
      ids.push(applied.signal.id);
      created += 1;
    }
    return { created, ids };
  });
}

export async function addRun(run: IngestRun): Promise<IngestRun> {
  return mutateAsync((db) => {
    db.runs.unshift(run);
    return run;
  });
}

export async function updateRun(
  id: string,
  patch: Partial<IngestRun>,
): Promise<IngestRun | null> {
  return mutateAsync((db) => {
    const idx = db.runs.findIndex((r) => r.id === id);
    if (idx < 0) return null;
    db.runs[idx] = { ...db.runs[idx], ...patch };
    return db.runs[idx];
  });
}

export function getSignal(id: string): Signal | undefined {
  return load().signals.find((s) => s.id === id);
}

export function getWatch(): WatchItem[] {
  return load().watch;
}

export async function addWatch(item: WatchItem): Promise<WatchItem> {
  return mutateAsync((db) => {
    db.watch.unshift(item);
    return item;
  });
}

export async function patchWatch(
  id: string,
  patch: Partial<WatchItem>,
): Promise<WatchItem | null> {
  return mutateAsync((db) => {
    const idx = db.watch.findIndex((w) => w.id === id);
    if (idx < 0) return null;
    db.watch[idx] = { ...db.watch[idx], ...patch };
    return db.watch[idx];
  });
}

export function getEngagements(): Engagement[] {
  return load().engagements;
}

export function getEngagement(id: string): Engagement | undefined {
  return load().engagements.find((e) => e.id === id);
}

export async function addEngagement(item: Engagement): Promise<Engagement> {
  return mutateAsync((db) => {
    db.engagements.unshift(item);
    return item;
  });
}

export async function patchEngagement(
  id: string,
  patch: Partial<Engagement>,
): Promise<Engagement | null> {
  return mutateAsync((db) => {
    const idx = db.engagements.findIndex((e) => e.id === id);
    if (idx < 0) return null;
    db.engagements[idx] = { ...db.engagements[idx], ...patch, updatedAt: new Date().toISOString() };
    return db.engagements[idx];
  });
}

export function lastRun(): IngestRun | null {
  return load().runs[0] ?? null;
}