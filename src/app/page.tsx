"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";
import { StatusPill } from "@/components/StatusPill";
import { getPulse, getSignals } from "@/lib/client";
import type { Pulse, Signal } from "@/lib/types";

const STEPS = [
  {
    n: "01",
    title: "Intel",
    href: "/signals",
    text: "Public breaches, KEV, CVEs, and OS releases. Refresh pulls the feeds.",
  },
  {
    n: "02",
    title: "Assets",
    href: "/watch",
    text: "What you protect. A match turns a news item into your problem.",
  },
  {
    n: "03",
    title: "Case",
    href: "/cases",
    text: "Open a paid case. They pay Cinder instead of the ransom.",
  },
  {
    n: "04",
    title: "Investigate",
    href: "/investigate",
    text: "Gemini plans. Policy decides. Nothing runs without a grant.",
  },
  {
    n: "05",
    title: "Ops",
    href: "/ops",
    text: "Typed commands on a granted host. Revert is a new inverse commit.",
  },
];

export default function HomePage() {
  const [pulse, setPulse] = useState<Pulse | null>(null);
  const [critical, setCritical] = useState<Signal[]>([]);
  const [cases, setCases] = useState<{ id: string; display_id: string; title: string; status: string }[]>([]);

  useEffect(() => {
    Promise.all([
      getPulse(),
      getSignals("?severity=critical&limit=6"),
      fetch("/api/v1/cases", { cache: "no-store" }).then(async (res) => {
        const body = (await res.json().catch(() => ({}))) as {
          items?: { id: string; display_id: string; title: string; status: string }[];
        };
        return body.items ?? [];
      }),
    ])
      .then(([p, s, c]) => {
        setPulse(p);
        setCritical(s.items);
        setCases(c.slice(0, 5));
      })
      .catch(() => undefined);
  }, []);

  const next = { href: "/signals", label: "Read intel" };

  return (
    <div className="px-4 md:px-8 py-8 max-w-[1200px]">
      <PageIntro
        kicker="Home"
        title="A client is hit. We get a key. We contain."
        body="Cinder watches public attacks, matches them to what you protect, opens a paid case, and only acts on a machine after the owner hands over a one-time key. That is the whole product."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-10">
        <Tile label="Intel 24h" value={String(pulse?.totals.last24h ?? "—")} href="/signals" />
        <Tile label="Watch hits" value={String(pulse?.totals.watchHits ?? "—")} href="/watch" />
        <Tile label="Open cases" value={String(cases.length)} href="/cases" />
        <Tile label="Ops" value="desk" href="/ops" />
      </div>

      <Link
        href={next.href}
        className="mb-10 h-11 px-5 bg-volcanic inline-flex items-center text-[12px] uppercase tracking-[0.06em]"
      >
        Next · {next.label}
      </Link>

      <div className="grid md:grid-cols-5 gap-px bg-line border border-line mb-12">
        {STEPS.map((s) => (
          <Link key={s.n} href={s.href} className="bg-void p-4 hover:bg-carbon">
            <div className="font-mono text-[11px] text-smoke">{s.n}</div>
            <div className="mt-2 text-[14px]">{s.title}</div>
            <p className="mt-2 text-[12px] text-ash leading-5">{s.text}</p>
          </Link>
        ))}
      </div>

      <div className="grid lg:grid-cols-2 gap-10">
        <div>
          <div className="text-[11px] uppercase tracking-[0.08em] text-smoke mb-3">Critical intel</div>
          <div className="border border-line">
            {critical.length === 0 ? (
              <div className="px-4 py-8 text-[13px] text-smoke">No critical items. Use Refresh intel.</div>
            ) : (
              critical.map((s) => (
                <Link
                  key={s.id}
                  href={`/signals/${s.id}`}
                  className="block px-4 py-3 border-t border-line first:border-t-0 hover:bg-graphite"
                >
                  <div className="font-mono text-[11px] text-smoke">{s.id}</div>
                  <div className="text-[13px] mt-1">{s.title}</div>
                </Link>
              ))
            )}
          </div>
        </div>
        <div>
          <div className="text-[11px] uppercase tracking-[0.08em] text-smoke mb-3">Cases</div>
          <div className="border border-line">
            {cases.length === 0 ? (
              <div className="px-4 py-8 text-[13px] text-smoke">No cases yet. Open one from Intel or Cases.</div>
            ) : (
              cases.map((row) => (
                <Link
                  key={row.id}
                  href="/cases"
                  className="flex items-center justify-between px-4 py-3 border-t border-line first:border-t-0 hover:bg-graphite"
                >
                  <div>
                    <div className="font-mono text-[11px] text-smoke">{row.display_id}</div>
                    <div className="text-[13px] mt-1">{row.title}</div>
                  </div>
                  <StatusPill tone={row.status === "active" ? "running" : "idle"} label={row.status} />
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Tile({
  label,
  value,
  href,
  tone,
}: {
  label: string;
  value: string;
  href: string;
  tone?: "open" | "wait" | "idle";
}) {
  return (
    <Link href={href} className="border border-line px-4 py-4 hover:bg-carbon">
      <div className="text-[11px] uppercase tracking-[0.08em] text-smoke">{label}</div>
      <div className="mt-3 text-[26px] tracking-[-0.03em]">{value}</div>
      {tone === "wait" ? <div className="mt-2 text-[11px] text-status-compiling">key waiting</div> : null}
      {tone === "open" ? <div className="mt-2 text-[11px] text-status-active">access open</div> : null}
    </Link>
  );
}
