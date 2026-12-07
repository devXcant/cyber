"use client";

import { FormEvent, useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";

type Incident = { id: string; display_id: string; title: string; severity: string; status: string };
type Run = {
  id: string;
  status: string;
  incident_display_id: string | null;
  incident_title: string | null;
  output: {
    plan?: {
      summary: string;
      severity: string;
      confidence: number;
      hypothesis: string;
      requestedCommands: string[];
      responsePlan: { step: number; action: string; risk: string; requiresApproval: boolean }[];
      model?: string;
    };
    policy?: { command: string; allow: boolean; reason: string }[];
    error?: string;
  } | null;
  created_at: string;
};

export default function InvestigatePage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [incidentId, setIncidentId] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => {
    fetch("/api/v1/incidents", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          window.location.href = "/login";
          return;
        }
        const body = (await res.json()) as { items: Incident[] };
        const items = body.items ?? [];
        setIncidents(items);
        if (!incidentId && items[0]) setIncidentId(items[0].id);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "failed"));
    fetch("/api/v1/ai/runs", { cache: "no-store" })
      .then(async (res) => {
        const body = (await res.json()) as { items: Run[] };
        setRuns(body.items ?? []);
      })
      .catch(() => undefined);
  };

  useEffect(() => {
    load();
  }, []);

  const run = async (event: FormEvent) => {
    event.preventDefault();
    if (!incidentId) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/v1/ai/investigate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ incidentId }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(body.error ?? "investigate failed");
        return;
      }
      load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="px-4 md:px-8 py-8">
      <PageIntro
        kicker="AI investigator"
        title="Gemini plans. Policy decides. Grants execute."
        body="The model reads the case, vulns, and findings, then recommends typed Cinder commands. It cannot run them. Isolation stays blocked until a signed ALLOW."
      />
      {error ? <div className="text-volcanic text-[13px] mb-4">{error}</div> : null}
      <form onSubmit={run} className="flex gap-2 mb-8">
        <select
          value={incidentId}
          onChange={(e) => setIncidentId(e.target.value)}
          className="h-9 px-3 bg-void border border-line text-[13px] outline-none"
        >
          {incidents.map((row) => (
            <option key={row.id} value={row.id}>
              {row.display_id} · {row.title}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={busy || !incidentId}
          className="h-9 px-4 border border-frost text-[11px] uppercase tracking-[0.06em] disabled:opacity-40"
        >
          {busy ? "Investigating" : "Investigate"}
        </button>
      </form>
      <div className="border border-line">
        {runs.length === 0 ? (
          <div className="px-4 py-6 text-[13px] text-smoke">No investigations yet.</div>
        ) : (
          runs.map((row) => (
            <div key={row.id} className="px-4 py-4 border-t border-line first:border-t-0">
              <div className="flex items-center justify-between gap-3">
                <div className="font-mono text-[12px] text-smoke">
                  {row.incident_display_id ?? "incident"} · {row.status}
                </div>
                <div className="text-[11px] uppercase tracking-[0.06em] text-smoke">
                  {row.output?.plan?.model ?? ""}
                </div>
              </div>
              {row.status === "failed" ? (
                <div className="mt-2 text-[13px] text-volcanic">
                  {row.output?.error ?? "Gemini did not return a plan."}
                </div>
              ) : null}
              {row.output?.plan ? (
                <>
                  <div className="mt-2 text-[14px]">{row.output.plan.summary}</div>
                  <div className="mt-1 text-[12px] text-smoke">
                    {row.output.plan.severity} · confidence {row.output.plan.confidence}
                  </div>
                  {row.output.plan.hypothesis ? (
                    <div className="mt-2 text-[13px] text-ash">{row.output.plan.hypothesis}</div>
                  ) : null}
                  <div className="mt-3 text-[11px] uppercase tracking-[0.08em] text-smoke">Requested tools</div>
                  <div className="mt-1 text-[12px] font-mono">
                    {(row.output.plan.requestedCommands ?? []).join(" · ") || "none"}
                  </div>
                  <div className="mt-3 text-[11px] uppercase tracking-[0.08em] text-smoke">Policy</div>
                  {(row.output.policy ?? []).map((p) => (
                    <div key={p.command} className="text-[12px] text-ash">
                      {p.command}: {p.allow ? "allow" : "deny"} · {p.reason}
                    </div>
                  ))}
                  <div className="mt-3 text-[11px] uppercase tracking-[0.08em] text-smoke">Plan</div>
                  {(row.output.plan.responsePlan ?? []).map((step) => (
                    <div key={step.step} className="text-[13px]">
                      {step.step}. {step.action} · {step.risk}
                      {step.requiresApproval ? " · approval" : ""}
                    </div>
                  ))}
                </>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
