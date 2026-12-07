"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { FlowGraph } from "@/components/FlowGraph";
import { StatusPill } from "@/components/StatusPill";
import { openTerminal, operator, runTerminal, type ShellView } from "@/lib/client";
import type { OperatorState } from "@/lib/operator";

const KEY = /^CIN-[A-Z0-9]{8}$/i;

export default function OperatorPage() {
  const [state, setState] = useState<OperatorState | null>(null);
  const [tabs, setTabs] = useState<ShellView[]>([]);
  const [active, setActive] = useState("");
  const [line, setLine] = useState("");
  const [busy, setBusy] = useState(false);
  const term = useRef<HTMLDivElement>(null);

  useEffect(() => {
    operator("peek").then(setState).catch(() => undefined);
    openTerminal()
      .then((session) => {
        setTabs([session]);
        setActive(session.id);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    term.current?.scrollTo({ top: term.current.scrollHeight });
  }, [tabs, active]);

  const session = tabs.find((t) => t.id === active) ?? null;
  const phase = state?.phase ?? "watching";
  const granted = Boolean(state?.grantedAt);
  const suspected = (state?.findings.length ?? 0) > 0 || phase !== "watching";

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const raw = line.trim();
    const cmd = KEY.test(raw) ? `grant ${raw.toUpperCase()}` : raw;
    if (!cmd || busy || !session) return;
    setLine("");
    setBusy(true);
    try {
      const next = await runTerminal(session.id, cmd);
      setTabs((prev) => prev.map((t) => (t.id === next.id ? next : t)));
      setState(await operator("peek"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-[calc(100vh-92px)] grid grid-rows-[auto_1fr_300px]">
      <div className="border-b border-line px-4 py-3 flex items-center justify-between gap-4">
        <div>
          <div className="text-[11px] uppercase tracking-[0.08em] text-volcanic">LAB operator · not a production agent</div>
          <div className="text-[13px] text-ash mt-1">
            LocalLabExecutor on this machine. Typed production commands land in apps/agent. This graph is not a case grant.
          </div>
        </div>
        <StatusPill
          tone={granted ? "active" : phase === "requested" ? "compiling" : "scanning"}
          label={granted ? "access open" : phase === "requested" ? "key required" : phase}
        />
      </div>
      <div className="min-h-0">
        <FlowGraph
          phase={phase}
          host={state?.hostname ?? "host"}
          suspected={suspected}
          granted={granted}
          findingCount={state?.findings.length ?? 0}
        />
      </div>
      <section className="bg-carbon flex flex-col min-h-0 border-t border-line">
        <div className="flex items-center border-b border-line">
          {tabs.map((tab, i) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActive(tab.id)}
              className={`px-4 h-9 text-[11px] uppercase tracking-[0.06em] border-r border-line ${
                tab.id === active ? "text-frost" : "text-smoke"
              }`}
            >
              tty {i + 1}
            </button>
          ))}
          <button
            type="button"
            onClick={async () => {
              const next = await openTerminal();
              setTabs((prev) => [...prev, next]);
              setActive(next.id);
            }}
            className="px-4 h-9 text-[11px] uppercase tracking-[0.06em] text-volcanic"
          >
            New terminal
          </button>
          <span className="ml-auto pr-4 font-mono text-[11px] text-smoke">{session?.cwd}</span>
        </div>
        <div ref={term} className="flex-1 overflow-y-auto px-4 py-3 font-mono text-[12px] leading-6">
          {(session?.lines ?? []).map((row, i) => (
            <div
              key={`${row.stream}-${i}-${row.text.slice(0, 12)}`}
              className={
                row.stream === "err"
                  ? "text-volcanic whitespace-pre-wrap"
                  : row.stream === "in"
                    ? "text-frost"
                    : "text-ash whitespace-pre-wrap"
              }
            >
              {row.stream === "in" ? `$ ${row.text}` : row.text}
            </div>
          ))}
        </div>
        <form onSubmit={submit} className="border-t border-line flex">
          <span className="px-4 py-3 font-mono text-[12px] text-volcanic">$</span>
          <input
            value={line}
            onChange={(e) => setLine(e.target.value)}
            placeholder="ls · cat /host/status · grant CIN-… · assess · contain"
            className="flex-1 bg-transparent font-mono text-[12px] outline-none"
            autoFocus
          />
        </form>
      </section>
    </div>
  );
}
