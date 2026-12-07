"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";

type CaseRow = {
  id: string;
  display_id: string;
  title: string;
  client_name: string;
  status: string;
  incident_count: number;
  updated_at: string;
};

export default function CasesPage() {
  const [items, setItems] = useState<CaseRow[]>([]);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");

  const load = () => {
    fetch("/api/v1/cases", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        const body = (await res.json()) as { items: CaseRow[] };
        setItems(body.items ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "failed"));
  };

  useEffect(() => {
    load();
  }, []);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    const res = await fetch("/api/v1/cases", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title, clientName: title }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(body.error ?? "create failed");
      return;
    }
    setTitle("");
    load();
  };

  return (
    <div className="px-4 md:px-8 py-8">
      <PageIntro
        kicker="Cases"
        title="Organization cases"
        body="Postgres. Tenant-scoped. Creating a case writes an incident and an audit row. The old Cases list under Engage is the imported JSON lab copy."
      />
      {error ? <div className="text-volcanic text-[13px] mb-4">{error}</div> : null}
      <form onSubmit={create} className="flex gap-2 mb-6">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Case title"
          className="h-9 flex-1 max-w-[360px] px-3 bg-void border border-line text-[13px] outline-none"
        />
        <button type="submit" className="h-9 px-4 border border-frost text-[11px] uppercase tracking-[0.06em]">
          Open case
        </button>
      </form>
      <div className="border border-line">
        {items.length === 0 ? (
          <div className="px-4 py-6 text-[13px] text-smoke">No cases in this organization.</div>
        ) : (
          items.map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-[140px_1fr_80px_40px] gap-3 px-4 py-3 border-t border-line first:border-t-0 text-[12px]"
            >
              <div className="font-mono text-smoke">{row.display_id}</div>
              <div>{row.title}</div>
              <div className="text-smoke">{row.status}</div>
              <div className="text-smoke">{row.incident_count}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
