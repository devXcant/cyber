"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";

type Item = {
  id: string;
  title: string;
  sha256: string | null;
  size_bytes: number | null;
  storage: string | null;
  created_at: string;
};

export default function EvidencePage() {
  const [items, setItems] = useState<Item[]>([]);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState("");

  const load = () => {
    fetch("/api/v1/evidence", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        const body = (await res.json()) as { items: Item[] };
        setItems(body.items ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "failed"));
  };

  useEffect(() => {
    load();
  }, []);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    const res = await fetch("/api/v1/evidence", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title, text }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(body.error ?? "store failed");
      return;
    }
    setTitle("");
    setText("");
    load();
  };

  return (
    <div className="px-4 md:px-8 py-8">
      <PageIntro
        kicker="Evidence"
        title="Hashed artifacts"
        body="Each object is SHA-256 hashed and written to local object storage or S3 when those keys are set. Nothing here is a placeholder file."
      />
      {error ? <div className="text-volcanic text-[13px] mb-4">{error}</div> : null}
      <form onSubmit={create} className="mb-6 flex flex-col gap-2 max-w-[560px]">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title"
          className="h-9 px-3 bg-void border border-line text-[13px] outline-none"
        />
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Notes or collected text"
          className="min-h-[120px] px-3 py-2 bg-void border border-line text-[13px] outline-none"
        />
        <button type="submit" className="h-9 px-4 border border-frost text-[11px] uppercase tracking-[0.06em] w-fit">
          Store evidence
        </button>
      </form>
      <div className="border border-line">
        {items.length === 0 ? (
          <div className="px-4 py-6 text-[13px] text-smoke">No evidence stored.</div>
        ) : (
          items.map((row) => (
            <div key={row.id} className="px-4 py-3 border-t border-line first:border-t-0">
              <div className="text-[14px]">{row.title}</div>
              <div className="font-mono text-[11px] text-slate">
                {row.storage} · {row.size_bytes ?? 0}b · {row.sha256}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
