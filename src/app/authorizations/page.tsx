"use client";

import { useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";

type Grant = {
  id: string;
  status: string;
  scopes: string[];
  host_id: string | null;
  case_id: string | null;
  expires_at: string | null;
  created_at: string;
  kind?: string;
  reason?: string | null;
};

export default function AuthorizationsPage() {
  const [items, setItems] = useState<Grant[]>([]);
  const [error, setError] = useState("");

  const load = () => {
    fetch("/api/v1/authorizations", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        if (!res.ok) throw new Error("failed");
        const body = (await res.json()) as { items: Grant[] };
        setItems(body.items);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "failed"));
  };

  useEffect(() => {
    load();
  }, []);

  const decide = async (id: string, decision: "ALLOW" | "DENY" | "REVOKE") => {
    const res = await fetch(`/api/v1/authorizations/${id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      setError(body.error ?? "decision failed");
      return;
    }
    load();
  };

  return (
    <div className="px-4 md:px-8 py-8">
      <PageIntro
        kicker="Authorizations"
        title="Signed grants"
        body="Not a checkbox. PENDING until ALLOW/DENY. Emergency grants are tighter, shorter, reason-required, and owner-only to approve. Resend mails owners and emergency contacts."
      />
      {error ? <div className="text-volcanic text-[13px] mb-4">{error}</div> : null}
      <div className="border border-line">
        {items.length === 0 ? (
          <div className="px-4 py-6 text-[13px] text-smoke">No authorization requests.</div>
        ) : (
          items.map((row) => (
            <div key={row.id} className="px-4 py-3 border-t border-line first:border-t-0">
              <div className="flex items-center justify-between gap-3">
                <div className="font-mono text-[12px]">{row.id}</div>
                <div className="text-[11px] uppercase tracking-[0.06em] text-smoke">
                  {row.kind === "emergency" ? "emergency · " : ""}
                  {row.status}
                </div>
              </div>
              <div className="mt-1 text-[12px] text-smoke">
                {(row.scopes ?? []).join(" · ") || "no scopes"}
              </div>
              {row.reason ? <div className="mt-1 text-[12px] text-ash">{row.reason}</div> : null}
              {row.status === "PENDING" ? (
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => decide(row.id, "ALLOW")}
                    className="h-7 px-3 border border-frost text-[11px] uppercase tracking-[0.06em]"
                  >
                    Allow
                  </button>
                  <button
                    type="button"
                    onClick={() => decide(row.id, "DENY")}
                    className="h-7 px-3 border border-line text-[11px] uppercase tracking-[0.06em]"
                  >
                    Deny
                  </button>
                </div>
              ) : row.status === "ACTIVE" ? (
                <button
                  type="button"
                  onClick={() => decide(row.id, "REVOKE")}
                  className="mt-2 h-7 px-3 border border-volcanic text-[11px] uppercase tracking-[0.06em]"
                >
                  Revoke
                </button>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
