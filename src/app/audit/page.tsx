"use client";

import { useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";

type Row = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  actor_type: string;
  actor_email: string | null;
  created_at: string;
};

export default function AuditPage() {
  const [items, setItems] = useState<Row[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/v1/audit", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        if (!res.ok) throw new Error("audit failed");
        const body = (await res.json()) as { items: Row[] };
        setItems(body.items);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "failed"));
  }, []);

  return (
    <div className="px-4 md:px-8 py-8">
      <PageIntro
        kicker="Audit"
        title="Who did what"
        body="Append-only. Every v1 write and every lab key read is a row. Nothing here is deleted."
      />
      {error ? <div className="text-volcanic text-[13px]">{error}</div> : null}
      <div className="border border-line">
        {items.length === 0 ? (
          <div className="px-4 py-6 text-[13px] text-smoke">No events yet.</div>
        ) : (
          items.map((row) => (
            <div
              key={row.id}
              className="grid grid-cols-[160px_1fr_140px] gap-3 px-4 py-3 border-t border-line first:border-t-0 text-[12px]"
            >
              <div className="font-mono text-smoke">
                {new Date(row.created_at).toISOString().replace("T", " ").slice(0, 19)}
              </div>
              <div>
                <span className="text-frost">{row.action}</span>
                <span className="text-smoke">
                  {" "}
                  {row.entity_type} {row.entity_id ?? ""}
                </span>
              </div>
              <div className="text-smoke truncate">{row.actor_email ?? row.actor_type}</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
