"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";
import { SectionRule } from "@/components/Annotation";
import { StatusPill } from "@/components/StatusPill";
import { createEngagement, getEngagements } from "@/lib/client";
import { fmtStamp, fmtUsd } from "@/lib/format";
import { padIndex } from "@/lib/id";
import type { Engagement } from "@/lib/types";

export default function EngagePage() {
  const router = useRouter();
  const [items, setItems] = useState<Engagement[]>([]);
  const [client, setClient] = useState("");
  const [sector, setSector] = useState("");
  const [ransom, setRansom] = useState("");
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("");

  useEffect(() => {
    getEngagements()
      .then((r) => setItems(r.items))
      .catch(() => undefined);
  }, []);

  return (
    <div className="px-4 md:px-8 py-8 max-w-[1280px]">
      <PageIntro
        kicker="Cases"
        title="Paid response instead of the ransom"
        body="A case is a named client plus a fee. Open one from Intel when a signal matches their stack, or start a blank case here. Authorization must be on file before Operator may act."
      />
      <SectionRule index={1} label="Open a case" extra="name the client" />
      <form
        className="grid md:grid-cols-2 gap-3 max-w-[720px] mb-12"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const created = await createEngagement({
              client,
              sector,
              ransomAskUsd: ransom ? Number(ransom) : null,
              authorized: ok,
            });
            router.push(`/engage/${created.id}`);
          } finally {
            setBusy(false);
          }
        }}
      >
        <input
          required
          value={client}
          onChange={(e) => setClient(e.target.value)}
          placeholder="client legal name"
          className="h-10 bg-void border border-line px-3 text-[13px] outline-none focus:border-frost"
        />
        <input
          value={sector}
          onChange={(e) => setSector(e.target.value)}
          placeholder="sector"
          className="h-10 bg-void border border-line px-3 text-[13px] outline-none focus:border-frost"
        />
        <input
          value={ransom}
          onChange={(e) => setRansom(e.target.value)}
          placeholder="ransom ask usd"
          inputMode="numeric"
          className="h-10 bg-void border border-line px-3 text-[13px] outline-none focus:border-frost"
        />
        <label className="flex items-center gap-3 text-[13px] text-ash">
          <input
            type="checkbox"
            checked={ok}
            onChange={(e) => setOk(e.target.checked)}
            className="accent-volcanic"
          />
          Signed authorization on file
        </label>
        <button
          type="submit"
          disabled={busy}
          className="h-10 bg-volcanic text-[12px] uppercase tracking-[0.08em] md:col-span-2"
        >
          Open engagement
        </button>
      </form>

      <SectionRule index={2} label="Desk" extra={`${items.length} cases`} />
      <input
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="filter by client or id"
        className="mb-3 h-10 w-full max-w-[320px] bg-void border border-line px-3 text-[13px] outline-none"
      />
      <div className="border border-line rounded-[6px] overflow-hidden">
        <div className="hidden lg:grid grid-cols-[40px_140px_1fr_110px_100px_120px] gap-3 px-4 py-2 text-[10px] uppercase tracking-[0.08em] text-smoke border-b border-line">
          <span>#</span>
          <span>Id</span>
          <span>Client</span>
          <span>Auth</span>
          <span>Status</span>
          <span>Fee</span>
        </div>
        {items.length === 0 ? (
          <div className="px-4 py-10 text-[13px] text-smoke">No cases yet.</div>
        ) : (
          items
            .filter((e) => {
              const q = filter.toLowerCase();
              if (!q) return true;
              return `${e.client} ${e.id} ${e.status}`.toLowerCase().includes(q);
            })
            .map((e, i) => (
            <Link
              key={e.id}
              href={`/engage/${e.id}`}
              className="grid grid-cols-1 lg:grid-cols-[40px_140px_1fr_110px_100px_120px] gap-1 lg:gap-3 px-4 py-3 border-t border-line first:border-t-0 hover:bg-graphite"
            >
              <span className="font-mono text-[12px] text-smoke">{padIndex(i + 1)}</span>
              <span className="font-mono text-[12px]">{e.id}</span>
              <span>
                <span className="text-[14px]">{e.client}</span>
                <span className="block text-[12px] text-smoke">{fmtStamp(e.updatedAt)}</span>
              </span>
              <StatusPill
                tone={e.authorization === "pending" ? "compiling" : e.authorization === "closed" ? "closed" : "active"}
                label={e.authorization}
              />
              <StatusPill
                tone={e.status === "active" ? "running" : e.status === "contained" ? "active" : "idle"}
                label={e.status}
              />
              <span className="font-mono text-[12px]">{fmtUsd(e.cinderFeeUsd)}</span>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
