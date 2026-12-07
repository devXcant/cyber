"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";
import { SectionRule } from "@/components/Annotation";
import { StatusPill } from "@/components/StatusPill";
import { addWatch, getWatch, patchWatch } from "@/lib/client";
import { age } from "@/lib/format";
import { padIndex } from "@/lib/id";
import type { Signal, WatchItem, WatchKind } from "@/lib/types";

const KINDS: WatchKind[] = ["company", "os", "app", "server", "product"];

export default function WatchPage() {
  const [items, setItems] = useState<WatchItem[]>([]);
  const [hits, setHits] = useState<Signal[]>([]);
  const [kind, setKind] = useState<WatchKind>("company");
  const [name, setName] = useState("");
  const [aliases, setAliases] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    const res = await getWatch();
    setItems(res.items);
    setHits(res.hits);
  };

  useEffect(() => {
    refresh().catch(() => undefined);
  }, []);

  return (
    <div className="px-4 md:px-8 py-8 max-w-[1280px]">
      <PageIntro
        kicker="Watchlist"
        title="What we protect"
        body="Add a company, OS, app, or server. When Intel mentions it, that item is a watch hit. Those hits are why you open a case."
      />
      <SectionRule index={1} label="Add a surface" extra="company · os · app · server · product" />
      <form
        className="grid md:grid-cols-2 gap-3 max-w-[720px] mb-12"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            await addWatch({ kind, name, aliases, notes });
            setName("");
            setAliases("");
            setNotes("");
            await refresh();
          } finally {
            setBusy(false);
          }
        }}
      >
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as WatchKind)}
          className="h-10 bg-void border border-line px-3 text-[13px] outline-none"
        >
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="name — e.g. Northwind Health"
          className="h-10 bg-void border border-line px-3 text-[13px] outline-none focus:border-frost"
        />
        <input
          value={aliases}
          onChange={(e) => setAliases(e.target.value)}
          placeholder="aliases, comma separated"
          className="h-10 bg-void border border-line px-3 text-[13px] outline-none focus:border-frost"
        />
        <input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="why this is in scope"
          className="h-10 bg-void border border-line px-3 text-[13px] outline-none focus:border-frost"
        />
        <button
          type="submit"
          disabled={busy}
          className="h-10 bg-volcanic text-[12px] uppercase tracking-[0.08em] md:col-span-2"
        >
          Put on watch
        </button>
      </form>

      <SectionRule index={2} label="Surfaces" extra={`${items.length} watched`} />
      <div className="border border-line rounded-[6px] overflow-hidden mb-12">
        {items.map((w, i) => (
          <div
            key={w.id}
            className="grid grid-cols-1 md:grid-cols-[40px_1fr_90px_80px_100px_90px] gap-2 md:gap-3 px-4 py-3 border-t border-line first:border-t-0"
          >
            <span className="font-mono text-[12px] text-smoke">{padIndex(i + 1)}</span>
            <div>
              <div className="text-[14px]">{w.name}</div>
              <div className="text-[12px] text-smoke">
                {w.kind} · {w.aliases.slice(0, 4).join(", ")}
              </div>
            </div>
            <StatusPill tone={w.status === "active" ? "active" : "idle"} label={w.status} />
            <span className="font-mono text-[12px] text-smoke">×{w.matchCount}</span>
            <span className="font-mono text-[12px] text-smoke">
              {w.lastMatchAt ? age(w.lastMatchAt) : "—"}
            </span>
            <button
              type="button"
              onClick={async () => {
                await patchWatch(w.id, {
                  status: w.status === "active" ? "paused" : "active",
                });
                await refresh();
              }}
              className="h-7 border border-line text-[10px] uppercase tracking-[0.08em] text-smoke"
            >
              {w.status === "active" ? "pause" : "resume"}
            </button>
          </div>
        ))}
      </div>

      <SectionRule index={3} label="Latest locks" extra="signals that touched a surface" />
      <div className="border border-line rounded-[6px] overflow-hidden">
        {hits.length === 0 ? (
          <div className="px-4 py-10 text-[13px] text-smoke">No matches yet. Kick ingest.</div>
        ) : (
          hits.map((s, i) => (
            <Link
              key={s.id}
              href={`/signals/${s.id}`}
              className="block px-4 py-3 border-t border-line first:border-t-0 hover:bg-graphite"
            >
              <div className="font-mono text-[12px] text-smoke">
                {padIndex(i + 1)} · {s.id} · watch ×{s.matchedWatchIds.length}
              </div>
              <div className="text-[14px] mt-1">{s.title}</div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
