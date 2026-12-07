"use client";

import { useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";

type Vuln = {
  id: string;
  cve: string;
  title: string;
  severity: string;
  source: string;
  url: string;
  ransomware_use: boolean;
  published_at: string | null;
};

type Health = {
  source: string;
  last_ok_at: string | null;
  last_error: string | null;
  consecutive_failures: number;
  fetched: number;
  created: number;
};

type Cluster = { id: string; key: string; title: string; severity: string; signal_count: number };

export default function VulnerabilitiesPage() {
  const [items, setItems] = useState<Vuln[]>([]);
  const [health, setHealth] = useState<Health[]>([]);
  const [clusters, setClusters] = useState<Cluster[]>([]);

  useEffect(() => {
    fetch("/api/v1/vulnerabilities", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        const body = (await res.json()) as { items: Vuln[] };
        setItems(body.items ?? []);
      })
      .catch(() => undefined);
    fetch("/api/v1/intel/health", { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json()) as { items: Health[]; clusters: Cluster[] };
        setHealth(body.items ?? []);
        setClusters(body.clusters ?? []);
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="px-4 md:px-8 py-8">
      <PageIntro
        kicker="Vulnerabilities"
        title="CVE product"
        body="CVEs persist from ingest into their own table. Clusters group the same CVE or vendor/product. Source health and backoff live here, not in the HTTP request."
      />
      <div className="grid md:grid-cols-2 gap-6 mb-8">
        <section className="border border-line">
          <div className="px-4 py-3 text-[11px] uppercase tracking-[0.08em] text-smoke border-b border-line">
            Source health
          </div>
          {health.length === 0 ? (
            <div className="px-4 py-6 text-[13px] text-smoke">No ingest yet. Refresh intel or run the worker.</div>
          ) : (
            health.map((row) => (
              <div key={row.source} className="px-4 py-3 border-t border-line first:border-t-0 text-[12px]">
                <div className="font-mono">{row.source}</div>
                <div className="text-smoke">
                  fetched {row.fetched} · created {row.created}
                  {row.last_error ? ` · ${row.last_error}` : ""}
                </div>
              </div>
            ))
          )}
        </section>
        <section className="border border-line">
          <div className="px-4 py-3 text-[11px] uppercase tracking-[0.08em] text-smoke border-b border-line">
            Clusters
          </div>
          {clusters.length === 0 ? (
            <div className="px-4 py-6 text-[13px] text-smoke">No clusters until ingest persists.</div>
          ) : (
            clusters.map((row) => (
              <div key={row.id} className="px-4 py-3 border-t border-line first:border-t-0 text-[12px]">
                <div>{row.title}</div>
                <div className="font-mono text-smoke">
                  {row.key} · {row.signal_count} · {row.severity}
                </div>
              </div>
            ))
          )}
        </section>
      </div>
      <div className="border border-line">
        {items.length === 0 ? (
          <div className="px-4 py-6 text-[13px] text-smoke">No CVEs stored yet.</div>
        ) : (
          items.map((row) => (
            <a
              key={row.id}
              href={row.url || undefined}
              className="block px-4 py-3 border-t border-line first:border-t-0"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="font-mono text-[12px]">{row.cve}</div>
                <div className="text-[11px] uppercase tracking-[0.06em] text-smoke">{row.severity}</div>
              </div>
              <div className="text-[13px] mt-1">{row.title}</div>
              {row.ransomware_use ? (
                <div className="text-[11px] uppercase tracking-[0.06em] text-volcanic mt-1">ransomware use</div>
              ) : null}
            </a>
          ))
        )}
      </div>
    </div>
  );
}
