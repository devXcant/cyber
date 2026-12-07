"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";

type Policy = { id: string; name: string; rules: { autoExec?: boolean }; created_at: string };

export default function PoliciesPage() {
  const [items, setItems] = useState<Policy[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const load = () => {
    fetch("/api/v1/policies", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        const body = (await res.json()) as { items: Policy[] };
        setItems(body.items ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "failed"));
  };

  useEffect(() => {
    load();
  }, []);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    const res = await fetch("/api/v1/policies", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, rules: { autoExec: false } }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(body.error ?? "create failed");
      return;
    }
    setName("");
    load();
  };

  return (
    <div className="px-4 md:px-8 py-8">
      <PageIntro
        kicker="Policies"
        title="Organization rules"
        body="Policy is the last gate before a job is queued. New rules default to no auto-exec. The evaluator still requires a live signed grant."
      />
      {error ? <div className="text-volcanic text-[13px] mb-4">{error}</div> : null}
      <form onSubmit={create} className="flex gap-2 mb-6">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Policy name"
          className="h-9 flex-1 max-w-[360px] px-3 bg-void border border-line text-[13px] outline-none"
        />
        <button type="submit" className="h-9 px-4 border border-frost text-[11px] uppercase tracking-[0.06em]">
          Add policy
        </button>
      </form>
      <div className="border border-line">
        {items.length === 0 ? (
          <div className="px-4 py-6 text-[13px] text-smoke">No org policies yet.</div>
        ) : (
          items.map((row) => (
            <div key={row.id} className="px-4 py-3 border-t border-line first:border-t-0">
              <div className="text-[14px]">{row.name}</div>
              <div className="text-[12px] text-smoke">auto-exec {row.rules?.autoExec ? "on" : "off"}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
