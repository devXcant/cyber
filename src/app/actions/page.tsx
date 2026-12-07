"use client";

import { useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";

type Row = {
  id: string;
  command_type: string;
  rollback_status: string | null;
  commit_hash: string | null;
  reverts_action_id: string | null;
  verified_at: string | null;
  created_at: string;
};

export default function ActionsPage() {
  const [items, setItems] = useState<Row[]>([]);
  const [error, setError] = useState("");

  const load = () => {
    fetch("/api/v1/actions", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        const body = (await res.json()) as { items: Row[] };
        setItems(body.items ?? []);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "failed"));
  };

  useEffect(() => {
    load();
  }, []);

  const revert = async (id: string) => {
    const res = await fetch(`/api/v1/actions/${id}/revert`, { method: "POST" });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(body.error ?? "revert failed");
      return;
    }
    load();
  };

  return (
    <div className="px-4 md:px-8 py-8">
      <PageIntro
        kicker="Change log"
        title="Commits on the host"
        body="Like reverting a push on GitHub: the original action stays. Revert writes a new inverse commit. No history rewrite. Irreversible commands stay marked."
      />
      {error ? <div className="text-volcanic text-[13px] mb-4">{error}</div> : null}
      <div className="border border-line">
        {items.length === 0 ? (
          <div className="px-4 py-6 text-[13px] text-smoke">No actions yet.</div>
        ) : (
          items.map((row) => (
            <div key={row.id} className="px-4 py-3 border-t border-line first:border-t-0">
              <div className="flex items-center justify-between gap-3">
                <div className="font-mono text-[12px]">{row.command_type}</div>
                <div className="text-[11px] uppercase tracking-[0.06em] text-smoke">
                  {row.rollback_status ?? "—"}
                </div>
              </div>
              <div className="mt-1 font-mono text-[11px] text-slate">
                {row.commit_hash?.slice(0, 12)}
                {row.reverts_action_id ? ` · reverts ${row.reverts_action_id.slice(0, 8)}` : ""}
                {row.verified_at ? " · verified" : ""}
              </div>
              {row.rollback_status === "available" || row.rollback_status === "verify_failed" ? (
                <button
                  type="button"
                  onClick={() => revert(row.id)}
                  className="mt-2 h-7 px-3 border border-frost text-[11px] uppercase tracking-[0.06em]"
                >
                  Revert
                </button>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
