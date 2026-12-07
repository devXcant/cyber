"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { CaseGraph, type CaseGraphPayload } from "@/components/CaseGraph";
import { PageIntro } from "@/components/PageIntro";
import { COMMAND_TYPES } from "@cinder/types";

type CaseRow = { id: string; display_id: string; title: string; status: string };
type Grant = { id: string; status: string; scopes: string[]; host_id: string | null; case_id: string | null };
type Job = {
  id: string;
  command_type: string;
  status: string;
  created_at: string;
  ok: boolean | null;
  output: unknown;
};
type Timeline = { at: string; kind: string; title: string; ref: string | null };

export default function OpsPage() {
  const [cases, setCases] = useState<CaseRow[]>([]);
  const [caseId, setCaseId] = useState("");
  const [graph, setGraph] = useState<CaseGraphPayload | null>(null);
  const [timeline, setTimeline] = useState<Timeline[]>([]);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [grantId, setGrantId] = useState("");
  const [command, setCommand] = useState<(typeof COMMAND_TYPES)[number]>("GET_SYSTEM_INFO");
  const [error, setError] = useState("");
  const [events, setEvents] = useState<string>("idle");

  const loadCases = () => {
    fetch("/api/v1/cases", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        const body = (await res.json()) as { items: CaseRow[] };
        const items = body.items ?? [];
        setCases(items);
        if (!caseId && items[0]) setCaseId(items[0].id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "failed"));
  };

  const loadCase = (id: string) => {
    if (!id) return;
    fetch(`/api/v1/cases/${id}/graph`, { cache: "no-store" })
      .then(async (res) => setGraph(await res.json()))
      .catch(() => undefined);
    fetch(`/api/v1/cases/${id}/timeline`, { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json()) as { items: Timeline[] };
        setTimeline(body.items ?? []);
      })
      .catch(() => undefined);
  };

  const loadLive = () => {
    fetch("/api/v1/authorizations", { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json()) as { items: Grant[] };
        const usable = (body.items ?? []).filter((g) => g.status === "ACTIVE" || g.status === "APPROVED");
        setGrants(usable);
        if (!grantId && usable[0]) setGrantId(usable[0].id);
      })
      .catch(() => undefined);
    fetch("/api/v1/jobs", { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json()) as { items: Job[] };
        setJobs(body.items ?? []);
      })
      .catch(() => undefined);
  };

  useEffect(() => {
    loadCases();
    loadLive();
    const t = setInterval(loadLive, 5000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    loadCase(caseId);
  }, [caseId]);

  useEffect(() => {
    const source = new EventSource("/api/v1/events");
    source.onmessage = (event) => {
      const body = JSON.parse(event.data) as { type?: string; at?: string };
      setEvents(body.type === "hello" ? "connected" : body.at ?? "live");
    };
    source.onerror = () => setEvents("reconnect");
    return () => source.close();
  }, []);

  const activeGrant = useMemo(() => grants.find((g) => g.id === grantId) ?? grants[0], [grantId, grants]);

  const enqueue = async (event: FormEvent) => {
    event.preventDefault();
    if (!activeGrant) return;
    const res = await fetch("/api/v1/jobs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ authorizationId: activeGrant.id, commandType: command, payload: {} }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setError(body.error ?? "job refused");
      return;
    }
    setError("");
    loadLive();
    loadCase(caseId);
  };

  return (
    <div className="px-4 md:px-8 py-8">
      <PageIntro
        kicker="Operations"
        title="Granted host control"
        body="Graph is the case, hosts, findings, and actions in Postgres. Commands are typed jobs. The enrolled agent pulls them. Lab VFS is not this page."
      />
      {error ? <div className="text-volcanic text-[13px] mb-4">{error}</div> : null}
      <div className="flex flex-wrap items-center gap-3 mb-4 text-[12px]">
        <select
          value={caseId}
          onChange={(e) => setCaseId(e.target.value)}
          className="h-9 px-3 bg-void border border-line outline-none"
        >
          {cases.map((row) => (
            <option key={row.id} value={row.id}>
              {row.display_id} · {row.title}
            </option>
          ))}
        </select>
        <span className="text-smoke uppercase tracking-[0.06em] text-[11px]">{events}</span>
      </div>
      <div className="border border-line h-[460px] mb-6">{graph?.case ? <CaseGraph data={graph} /> : null}</div>
      <div className="grid md:grid-cols-2 gap-6">
        <section className="border border-line p-4">
          <div className="text-[11px] uppercase tracking-[0.08em] text-smoke mb-3">Host RPC</div>
          <form onSubmit={enqueue} className="flex flex-col gap-3">
            <select
              value={activeGrant?.id ?? ""}
              onChange={(e) => setGrantId(e.target.value)}
              className="h-9 px-3 bg-void border border-line outline-none"
            >
              {grants.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.status} · {g.id.slice(0, 8)} · {(g.scopes ?? []).slice(0, 2).join(",")}
                </option>
              ))}
            </select>
            <select
              value={command}
              onChange={(e) => setCommand(e.target.value as (typeof COMMAND_TYPES)[number])}
              className="h-9 px-3 bg-void border border-line outline-none"
            >
              {COMMAND_TYPES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <button type="submit" className="h-9 border border-frost text-[11px] uppercase tracking-[0.06em]">
              Enqueue on granted host
            </button>
          </form>
          <div className="mt-4 border-t border-line">
            {jobs.length === 0 ? (
              <div className="py-4 text-[13px] text-smoke">No jobs yet.</div>
            ) : (
              jobs.slice(0, 12).map((job) => (
                <div key={job.id} className="py-2 border-t border-line first:border-t-0">
                  <div className="font-mono text-[12px]">{job.command_type}</div>
                  <div className="text-[11px] text-smoke">
                    {job.status}
                    {job.ok === true ? " · ok" : job.ok === false ? " · failed" : ""}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
        <section className="border border-line p-4">
          <div className="text-[11px] uppercase tracking-[0.08em] text-smoke mb-3">Timeline</div>
          {timeline.length === 0 ? (
            <div className="text-[13px] text-smoke">No events on this case.</div>
          ) : (
            timeline.map((row, i) => (
              <div key={`${row.at}-${i}`} className="py-2 border-t border-line first:border-t-0">
                <div className="text-[11px] uppercase tracking-[0.06em] text-smoke">{row.kind}</div>
                <div className="text-[13px]">{row.title}</div>
                <div className="font-mono text-[11px] text-slate">{row.at}</div>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
