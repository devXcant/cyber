import type { Signal, WatchItem } from "./types";

const BANNED_ALONE = new Set([
  "linux",
  "unix",
  "web",
  "api",
  "os",
  "app",
  "server",
  "play",
  "ios",
  "mac",
  "update",
  "security",
  "cloud",
]);

function haystack(signal: Signal): string {
  return [
    signal.title,
    signal.summary,
    signal.vendor,
    signal.product,
    ...signal.cves,
    ...signal.hints.map((h) => h.value),
  ]
    .join(" ")
    .toLowerCase();
}

function escaped(alias: string): string {
  return alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function tokenHit(text: string, alias: string): boolean {
  const needle = alias.trim().toLowerCase();
  if (needle.length < 4 && BANNED_ALONE.has(needle)) return false;
  if (needle.length < 3) return false;
  if (BANNED_ALONE.has(needle)) return false;
  const re = new RegExp(`(?:^|[^a-z0-9])${escaped(needle)}(?:[^a-z0-9]|$)`, "i");
  return re.test(text);
}

export function matchWatch(signal: Signal, watch: WatchItem[]): string[] {
  const text = haystack(signal);
  const hits: string[] = [];
  for (const item of watch) {
    if (item.status !== "active") continue;
    const names = [item.name, ...item.aliases].map((v) => v.toLowerCase().trim());
    if (names.some((alias) => tokenHit(text, alias))) {
      hits.push(item.id);
    }
  }
  return hits;
}

export function applyMatches(
  signal: Signal,
  watch: WatchItem[],
): { signal: Signal; watch: WatchItem[] } {
  const ids = matchWatch(signal, watch);
  const now = signal.ingestedAt;
  const nextWatch = watch.map((item) => {
    if (!ids.includes(item.id)) return item;
    return {
      ...item,
      lastMatchAt: now,
      matchCount: item.matchCount + 1,
    };
  });
  return {
    signal: { ...signal, matchedWatchIds: ids },
    watch: nextWatch,
  };
}

export function clusterKey(signal: Signal): string {
  const cve = signal.cves[0];
  if (cve) return `cve:${cve.toLowerCase()}`;
  const vendor = signal.vendor.trim().toLowerCase();
  const product = signal.product.trim().toLowerCase();
  if (vendor && product) return `vp:${vendor}:${product}`;
  const day = signal.publishedAt.slice(0, 10);
  const stem = signal.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 6)
    .join("-");
  return `t:${day}:${stem}`;
}
