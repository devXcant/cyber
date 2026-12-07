"use client";

import { useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";

type CaseRow = { display_id: string; title: string; status: string; updated_at: string };
type Grant = { id: string; status: string; kind?: string; scopes: string[]; created_at: string };

export default function PortalPage() {
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [grants, setGrants] = useState<Grant[]>([]);

  useEffect(() => {
    fetch("/api/v1/cases", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        const body = (await res.json()) as { items: CaseRow[] };
        setCases(body.items ?? []);
      })
      .catch(() => undefined);
    fetch("/api/v1/authorizations", { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json()) as { items: Grant[] };
        setGrants(body.items ?? []);
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="px-4 md:px-8 py-8">
      <PageIntro
        kicker="Customer portal"
        title="What we are doing for you"
        body="Status of your cases and the access you granted. This is not the operator desk. Containment happens only after you ALLOW a signed grant."
      />
      <div className="grid md:grid-cols-2 gap-6">
        <section className="border border-line">
          <div className="px-4 py-3 text-[11px] uppercase tracking-[0.08em] text-smoke border-b border-line">
            Your cases
          </div>
          {cases.length === 0 ? (
            <div className="px-4 py-6 text-[13px] text-smoke">No open work.</div>
          ) : (
            cases.map((row) => (
              <div key={row.display_id} className="px-4 py-3 border-t border-line first:border-t-0">
                <div className="font-mono text-[12px] text-smoke">{row.display_id}</div>
                <div className="text-[14px]">{row.title}</div>
                <div className="text-[11px] uppercase tracking-[0.06em] text-smoke mt-1">{row.status}</div>
              </div>
            ))
          )}
        </section>
        <section className="border border-line">
          <div className="px-4 py-3 text-[11px] uppercase tracking-[0.08em] text-smoke border-b border-line">
            Access you granted
          </div>
          {grants.length === 0 ? (
            <div className="px-4 py-6 text-[13px] text-smoke">No grants.</div>
          ) : (
            grants.map((row) => (
              <div key={row.id} className="px-4 py-3 border-t border-line first:border-t-0">
                <div className="text-[13px]">
                  {row.kind === "emergency" ? "Emergency · " : ""}
                  {row.status}
                </div>
                <div className="text-[12px] text-smoke">{(row.scopes ?? []).join(" · ")}</div>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
