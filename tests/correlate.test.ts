import assert from "node:assert/strict";
import { test } from "node:test";
import { clusterKey, matchWatch } from "../src/lib/correlate";
import type { Signal, WatchItem } from "../src/lib/types";

function signal(partial: Partial<Signal>): Signal {
  return {
    id: "SIG-1",
    source: "cisa-kev",
    kind: "cve",
    title: "Linux Kernel use-after-free",
    summary: "Affects linux kernel 6.8",
    url: "https://example.test",
    publishedAt: "2026-09-01T00:00:00.000Z",
    ingestedAt: "2026-09-01T00:00:00.000Z",
    severity: "high",
    confidence: 0.8,
    hints: [],
    cves: ["CVE-2026-1111"],
    vendor: "linux",
    product: "kernel",
    ransomwareUse: false,
    rawKey: "k1",
    matchedWatchIds: [],
    ...partial,
  };
}

function watch(partial: Partial<WatchItem>): WatchItem {
  return {
    id: "W-1",
    kind: "os",
    name: "Ubuntu",
    aliases: ["ubuntu", "debian", "linux kernel"],
    notes: "",
    status: "active",
    createdAt: "2026-01-01T00:00:00.000Z",
    lastMatchAt: null,
    matchCount: 0,
    ...partial,
  };
}

test("banned lone linux does not match", () => {
  const hits = matchWatch(signal({ title: "Generic linux update", summary: "", cves: [], vendor: "", product: "" }), [
    watch({ aliases: ["linux"] }),
  ]);
  assert.equal(hits.length, 0);
});

test("linux kernel token matches", () => {
  const hits = matchWatch(signal({}), [watch({ aliases: ["linux kernel"] })]);
  assert.equal(hits[0], "W-1");
});

test("short tokens under 3 never match", () => {
  const hits = matchWatch(signal({ title: "os crash", summary: "", cves: [] }), [watch({ aliases: ["os"] })]);
  assert.equal(hits.length, 0);
});

test("cluster prefers CVE", () => {
  assert.equal(clusterKey(signal({})), "cve:cve-2026-1111");
});
