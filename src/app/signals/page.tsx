"use client";

import { useEffect, useMemo, useState } from "react";
import { PageIntro } from "@/components/PageIntro";
import { SectionRule } from "@/components/Annotation";
import { SignalTable } from "@/components/SignalTable";
import { getSignals } from "@/lib/client";
import type { Severity, Signal, SignalKind, SourceId } from "@/lib/types";

const KINDS: Array<SignalKind | ""> = [
  "",
  "breach",
  "exploit-in-wild",
  "cve",
  "advisory",
  "os-release",
  "ransomware",
  "news",
];
const SEVS: Array<Severity | ""> = ["", "critical", "high", "medium", "low", "info"];
const SOURCES: Array<SourceId | ""> = [
  "",
  "cisa-kev",
  "nvd",
  "cisa-alerts",
  "bleeping",
  "krebs",
  "thn",
  "ubuntu",
  "msrc",
  "apple",
];

export default function SignalsPage() {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<SignalKind | "">("");
  const [severity, setSeverity] = useState<Severity | "">("");
  const [source, setSource] = useState<SourceId | "">("");
  const [watch, setWatch] = useState(false);
  const [items, setItems] = useState<Signal[]>([]);
  const [total, setTotal] = useState(0);

  const query = useMemo(() => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (kind) p.set("kind", kind);
    if (severity) p.set("severity", severity);
    if (source) p.set("source", source);
    if (watch) p.set("watch", "1");
    p.set("limit", "80");
    return `?${p.toString()}`;
  }, [q, kind, severity, source, watch]);

  useEffect(() => {
    let live = true;
    getSignals(query)
      .then((res) => {
        if (!live) return;
        setItems(res.items);
        setTotal(res.total);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [query]);

  return (
    <div className="px-4 md:px-8 py-8 max-w-[1280px]">
      <PageIntro
        kicker="Intel"
        title="What is happening in the wild"
        body="This is the public feed. Refresh intel at the top pulls CISA, NVD, OS advisories, and security news. Open a row to see if it hits your watchlist, then open a paid case."
      />
      <SectionRule index={1} label="Filters" extra={`${total} matching`} />
      <div className="grid md:grid-cols-5 gap-3 mb-10">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="search title, cve, vendor"
          className="h-10 bg-void border border-line px-3 text-[13px] text-frost placeholder:text-slate outline-none focus:border-frost"
        />
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as SignalKind | "")}
          className="h-10 bg-void border border-line px-3 text-[13px] text-frost outline-none"
        >
          {KINDS.map((k) => (
            <option key={k || "all"} value={k}>
              {k || "all kinds"}
            </option>
          ))}
        </select>
        <select
          value={severity}
          onChange={(e) => setSeverity(e.target.value as Severity | "")}
          className="h-10 bg-void border border-line px-3 text-[13px] text-frost outline-none"
        >
          {SEVS.map((k) => (
            <option key={k || "all"} value={k}>
              {k || "all severity"}
            </option>
          ))}
        </select>
        <select
          value={source}
          onChange={(e) => setSource(e.target.value as SourceId | "")}
          className="h-10 bg-void border border-line px-3 text-[13px] text-frost outline-none"
        >
          {SOURCES.map((k) => (
            <option key={k || "all"} value={k}>
              {k || "all sources"}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setWatch((v) => !v)}
          className={`h-10 border text-[11px] uppercase tracking-[0.08em] ${
            watch ? "border-volcanic text-volcanic" : "border-line text-smoke"
          }`}
        >
          Watch lock {watch ? "on" : "off"}
        </button>
      </div>
      <SectionRule index={2} label="Feed" extra="click a row" />
      <SignalTable items={items} />
    </div>
  );
}
