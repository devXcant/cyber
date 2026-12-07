"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { SectionRule } from "@/components/Annotation";
import { StatusPill, stepTone } from "@/components/StatusPill";
import { getEngagement, patchEngagement } from "@/lib/client";
import { fmtStamp, fmtUsd } from "@/lib/format";
import { padIndex } from "@/lib/id";
import type { Engagement, Playbook, Signal, StepStatus } from "@/lib/types";

export default function EngagementDesk() {
  const params = useParams<{ id: string }>();
  const [engagement, setEngagement] = useState<Engagement | null>(null);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [playbook, setPlaybook] = useState<Playbook | null>(null);
  const [ransom, setRansom] = useState("");
  const [notes, setNotes] = useState("");

  const refresh = async () => {
    const res = await getEngagement(params.id);
    setEngagement(res.engagement);
    setSignals(res.signals);
    setPlaybook(res.playbook);
    setNotes(res.engagement.notes);
    setRansom(res.engagement.ransomAskUsd ? String(res.engagement.ransomAskUsd) : "");
  };

  useEffect(() => {
    refresh().catch(() => undefined);
  }, [params.id]);

  if (!engagement) {
    return <div className="px-8 py-16 text-[13px] text-smoke">loading case</div>;
  }

  const savings =
    engagement.ransomAskUsd && engagement.ransomAskUsd > engagement.cinderFeeUsd
      ? engagement.ransomAskUsd - engagement.cinderFeeUsd
      : null;

  return (
    <div className="px-4 md:px-8 py-8 max-w-[980px]">
      <div className="flex items-center gap-3 text-[12px] uppercase tracking-[0.08em] text-smoke mb-6">
        <Link href="/engage">03 Engage</Link>
        <span>/</span>
        <span className="font-mono text-frost lowercase tracking-normal">{engagement.id}</span>
      </div>
      <h1 className="text-[34px] leading-[1.2] tracking-[-0.025em] font-light">
        {engagement.client}
      </h1>
      <div className="mt-4 flex flex-wrap gap-4">
        <StatusPill
          tone={engagement.authorization === "pending" ? "compiling" : "active"}
          label={engagement.authorization}
        />
        <StatusPill
          tone={engagement.status === "active" ? "running" : "idle"}
          label={engagement.status}
        />
        <span className="text-[12px] text-smoke">{engagement.sector || "sector unset"}</span>
        <span className="font-mono text-[12px] text-smoke">{fmtStamp(engagement.updatedAt)}</span>
      </div>

      {engagement.authorization === "pending" ? (
        <div className="mt-8 border border-volcanic px-5 py-4 flex items-center justify-between gap-4">
          <p className="text-[13px] text-ash max-w-[520px]">
            Steps stay locked until the client signs. Cinder will not act on a live environment without that.
          </p>
          <button
            type="button"
            onClick={async () => {
              await patchEngagement(engagement.id, { authorization: "signed" });
              await refresh();
            }}
            className="h-10 px-4 bg-volcanic text-[11px] uppercase tracking-[0.08em] shrink-0"
          >
            Mark signed
          </button>
        </div>
      ) : null}

      <div className="mt-12 grid md:grid-cols-3 gap-3">
        <div className="border border-line rounded-[6px] px-5 py-5">
          <div className="text-[11px] uppercase tracking-[0.08em] text-smoke">Cinder fee</div>
          <div className="mt-3 text-[28px] tracking-[-0.03em]">{fmtUsd(engagement.cinderFeeUsd)}</div>
        </div>
        <div className="border border-line rounded-[6px] px-5 py-5">
          <div className="text-[11px] uppercase tracking-[0.08em] text-smoke">Ransom ask</div>
          <div className="mt-3 text-[28px] tracking-[-0.03em]">
            {engagement.ransomAskUsd ? fmtUsd(engagement.ransomAskUsd) : "—"}
          </div>
        </div>
        <div className="border border-line rounded-[6px] px-5 py-5">
          <div className="text-[11px] uppercase tracking-[0.08em] text-smoke">Kept vs ransom</div>
          <div className="mt-3 text-[28px] tracking-[-0.03em] text-status-active">
            {savings ? fmtUsd(savings) : "—"}
          </div>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <input
          value={ransom}
          onChange={(e) => setRansom(e.target.value)}
          placeholder="update ransom ask"
          className="h-10 bg-void border border-line px-3 text-[13px] outline-none"
        />
        <button
          type="button"
          onClick={async () => {
            await patchEngagement(engagement.id, {
              ransomAskUsd: ransom ? Number(ransom) : null,
            });
            await refresh();
          }}
          className="h-10 px-4 border border-frost text-[11px] uppercase tracking-[0.08em]"
        >
          Recalc fee
        </button>
        {(["contained", "restored", "billed"] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={async () => {
              await patchEngagement(engagement.id, { status: st });
              await refresh();
            }}
            className="h-10 px-4 border border-line text-[11px] uppercase tracking-[0.08em] text-smoke"
          >
            {st}
          </button>
        ))}
      </div>

      <div className="mt-12">
        <SectionRule index={1} label="Attached signals" />
        {signals.length === 0 ? (
          <p className="text-[14px] text-smoke">Opened without a signal. Attach one from the feed next pass.</p>
        ) : (
          <div className="border border-line rounded-[6px] overflow-hidden">
            {signals.map((s, i) => (
              <Link
                key={s.id}
                href={`/signals/${s.id}`}
                className="block px-4 py-3 border-t border-line first:border-t-0 hover:bg-graphite"
              >
                <div className="font-mono text-[12px] text-smoke">
                  {padIndex(i + 1)} · {s.id}
                </div>
                <div className="text-[14px] mt-1">{s.title}</div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="mt-12">
        <SectionRule index={2} label={playbook?.name ?? "Playbook"} extra={playbook?.family} />
        <ol className="space-y-2">
          {engagement.steps.map((step, i) => (
            <li key={step.id} className="border border-line rounded-[6px] px-4 py-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex gap-4">
                  <span className="font-mono text-[13px]">{padIndex(i + 1)}</span>
                  <div>
                    <div className="text-[12px] uppercase tracking-[0.08em]">{step.title}</div>
                    <p className="mt-2 text-[14px] leading-[1.5] text-ash font-normal max-w-[560px]">
                      {step.detail}
                    </p>
                  </div>
                </div>
                <StatusPill tone={stepTone(step.status)} label={step.status} />
              </div>
              {engagement.authorization !== "pending" ? (
                <div className="mt-4 flex gap-2 pl-9">
                  {(["pending", "running", "done", "blocked"] as StepStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={async () => {
                        await patchEngagement(engagement.id, {
                          stepId: step.id,
                          stepStatus: st,
                        });
                        await refresh();
                      }}
                      className={`h-7 px-2 text-[10px] uppercase tracking-[0.08em] border ${
                        step.status === st ? "border-frost text-frost" : "border-line text-smoke"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-12">
        <SectionRule index={3} label="Case notes" />
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={6}
          className="w-full bg-void border border-line p-4 text-[14px] outline-none focus:border-frost"
        />
        <button
          type="button"
          onClick={async () => {
            await patchEngagement(engagement.id, { notes });
            await refresh();
          }}
          className="mt-3 h-10 px-4 border border-frost text-[11px] uppercase tracking-[0.08em]"
        >
          Save notes
        </button>
      </div>
    </div>
  );
}
