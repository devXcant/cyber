"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";

type Report = { id: string; display_id: string; title: string; sha256: string | null; created_at: string };
type CaseRow = { id: string; display_id: string; title: string };

export default function ReportsPage() {
  const [items, setItems] = useState<Report[]>([]);
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [caseId, setCaseId] = useState("");
  const [error, setError] = useState("");

  const load = () => {
    fetch("/api/v1/reports", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        const body = (await res.json()) as { items: Report[] };
        setItems(body.items ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "failed"));
    fetch("/api/v1/cases", { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json()) as { items: CaseRow[] };
        const next = body.items ?? [];
        setCases(next);
        if (!caseId && next[0]) setCaseId(next[0].id);
      })
      .catch(() => undefined);
  };

  useEffect(() => {
    load();
  }, []);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    const res = await fetch("/api/v1/reports", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ caseId }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(body.error ?? "report failed");
      return;
    }
    load();
  };

  return (
    <div className="px-4 md:px-8 py-8">
      <PageIntro
        kicker="Reports"
        title="Case writeups"
        body="Builds a markdown report from grants and actions, stores it hashed in object storage (local until S3 keys exist)."
      />
      {error ? <div className="text-volcanic text-[13px] mb-4">{error}</div> : null}
      <form onSubmit={create} className="flex gap-2 mb-6">
        <select
          value={caseId}
          onChange={(e) => setCaseId(e.target.value)}
          className="h-9 px-3 bg-void border border-line text-[13px] outline-none"
        >
          {cases.map((row) => (
            <option key={row.id} value={row.id}>
              {row.display_id} · {row.title}
            </option>
          ))}
        </select>
        <button type="submit" className="h-9 px-4 border border-frost text-[11px] uppercase tracking-[0.06em]">
          Generate
        </button>
      </form>
      <div className="border border-line">
        {items.length === 0 ? (
          <div className="px-4 py-6 text-[13px] text-smoke">No reports.</div>
        ) : (
          items.map((row) => (
            <div key={row.id} className="px-4 py-3 border-t border-line first:border-t-0">
              <div className="font-mono text-[12px] text-smoke">{row.display_id}</div>
              <div className="text-[14px]">{row.title}</div>
              <div className="font-mono text-[11px] text-slate">{row.sha256}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
