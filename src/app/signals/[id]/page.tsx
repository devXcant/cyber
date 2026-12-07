"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SectionRule } from "@/components/Annotation";
import { StatusPill, severityTone } from "@/components/StatusPill";
import { createEngagement, getSignal } from "@/lib/client";
import { conf, fmtStamp, fmtUsd } from "@/lib/format";
import { SOURCE_META } from "@/lib/sources";
import { padIndex } from "@/lib/id";
import type { Playbook, Signal, WatchItem } from "@/lib/types";

export default function SignalDossier() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [signal, setSignal] = useState<Signal | null>(null);
  const [watch, setWatch] = useState<WatchItem[]>([]);
  const [playbook, setPlaybook] = useState<Playbook | null>(null);
  const [fee, setFee] = useState(0);
  const [client, setClient] = useState("");
  const [ransom, setRansom] = useState("");
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getSignal(params.id)
      .then((res) => {
        setSignal(res.signal);
        setWatch(res.watch);
        setPlaybook(res.playbook);
        setFee(res.fee);
      })
      .catch(() => setErr("signal not in store"));
  }, [params.id]);

  if (!signal) {
    return (
      <div className="px-8 py-16 text-[13px] text-smoke">
        {err || "loading dossier"}
      </div>
    );
  }

  return (
    <div className="px-4 md:px-8 py-8 max-w-[980px]">
      <div className="flex items-center gap-3 text-[12px] uppercase tracking-[0.08em] text-smoke mb-6">
        <Link href="/signals">02 Signals</Link>
        <span>/</span>
        <span className="font-mono text-frost lowercase tracking-normal">{signal.id}</span>
      </div>
      <h1 className="text-[34px] leading-[1.2] tracking-[-0.025em] font-light max-w-[720px]">
        {signal.title}
      </h1>
      <div className="mt-4 flex flex-wrap gap-4 items-center">
        <StatusPill tone={severityTone(signal.severity)} label={signal.severity} />
        <span className="text-[12px] uppercase tracking-[0.08em] text-smoke">
          {SOURCE_META[signal.source].label}
        </span>
        <span className="font-mono text-[12px] text-smoke">{conf(signal.confidence)}</span>
        <span className="font-mono text-[12px] text-smoke">{fmtStamp(signal.publishedAt)}</span>
      </div>

      <div className="mt-12">
        <SectionRule index={1} label="Source" extra={<a href={signal.url} target="_blank" rel="noreferrer">origin →</a>} />
        <p className="text-[15px] leading-[1.5] text-ash font-normal max-w-[640px]">
          {signal.summary || "No summary shipped with this item."}
        </p>
        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-[12px]">
          <div>
            <div className="uppercase tracking-[0.08em] text-smoke">Kind</div>
            <div className="mt-1 text-frost">{signal.kind}</div>
          </div>
          <div>
            <div className="uppercase tracking-[0.08em] text-smoke">Vendor</div>
            <div className="mt-1 text-frost">{signal.vendor || "—"}</div>
          </div>
          <div>
            <div className="uppercase tracking-[0.08em] text-smoke">Product</div>
            <div className="mt-1 text-frost">{signal.product || "—"}</div>
          </div>
          <div>
            <div className="uppercase tracking-[0.08em] text-smoke">Ransomware use</div>
            <div className="mt-1 text-frost">{signal.ransomwareUse ? "known" : "not listed"}</div>
          </div>
        </div>
      </div>

      <div className="mt-12">
        <SectionRule index={2} label="Hints" extra="extracted from the public record only" />
        <div className="flex flex-wrap gap-2">
          {signal.hints.length === 0 && signal.cves.length === 0 ? (
            <span className="text-[13px] text-smoke">No structured hints on this item.</span>
          ) : null}
          {signal.cves.map((c) => (
            <span key={c} className="border border-line px-2 py-1 font-mono text-[12px]">
              {c}
            </span>
          ))}
          {signal.hints
            .filter((h) => h.kind !== "cve")
            .map((h) => (
              <span
                key={`${h.kind}:${h.value}`}
                className="border border-line px-2 py-1 text-[12px] text-ash"
              >
                <span className="text-smoke uppercase tracking-[0.08em] mr-2">{h.kind}</span>
                {h.value}
              </span>
            ))}
        </div>
      </div>

      <div className="mt-12">
        <SectionRule index={3} label="Watch correlation" extra={`${watch.length} surfaces`} />
        {watch.length === 0 ? (
          <p className="text-[14px] text-smoke">No watched surface matched this signal.</p>
        ) : (
          <div className="border border-line rounded-[6px] overflow-hidden">
            {watch.map((w, i) => (
              <div key={w.id} className="px-4 py-3 border-t border-line first:border-t-0">
                <div className="font-mono text-[12px] text-smoke">
                  {padIndex(i + 1)} · {w.id}
                </div>
                <div className="text-[14px] mt-1">
                  {w.name} <span className="text-smoke">· {w.kind}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-12">
        <SectionRule index={4} label="Response" extra={playbook?.name} />
        <p className="text-[14px] text-ash max-w-[560px] font-normal">{playbook?.summary}</p>
        <ol className="mt-6 space-y-5">
          {playbook?.steps.map((step, i) => (
            <li key={step.title} className="border-t border-line pt-3">
              <div className="flex gap-4">
                <span className="font-mono text-[13px] text-frost">{padIndex(i + 1)}</span>
                <div>
                  <div className="text-[12px] uppercase tracking-[0.08em]">{step.title}</div>
                  <p className="mt-2 text-[15px] leading-[1.5] text-ash font-normal max-w-[560px]">
                    {step.detail}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-12 border border-line rounded-[6px] p-[30px] bg-carbon">
        <div className="text-[11px] uppercase tracking-[0.08em] text-smoke">05 Open a case</div>
        <p className="mt-3 text-[14px] text-ash max-w-[480px] font-normal">
          This form starts a paid case for a named client and attaches this intel item. It does not
          grant host access. After you create it, the owner still copies a key on Host and pastes it in Operator.
        </p>
        <div className="mt-6 text-[28px] tracking-[-0.03em]">{fmtUsd(fee)}</div>
        <div className="text-[12px] text-smoke mt-1">indicative Cinder fee</div>
        <form
          className="mt-6 grid gap-3 max-w-[420px]"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setErr("");
            try {
              const created = await createEngagement({
                client,
                signalId: signal.id,
                ransomAskUsd: ransom ? Number(ransom) : null,
                authorized: ok,
              });
              router.push(`/engage/${created.id}`);
            } catch (error) {
              setErr(error instanceof Error ? error.message : "failed");
            } finally {
              setBusy(false);
            }
          }}
        >
          <input
            required
            value={client}
            onChange={(e) => setClient(e.target.value)}
            placeholder="client legal name"
            className="h-10 bg-void border border-line px-3 text-[13px] outline-none focus:border-frost"
          />
          <input
            value={ransom}
            onChange={(e) => setRansom(e.target.value)}
            placeholder="ransom ask usd (optional)"
            inputMode="numeric"
            className="h-10 bg-void border border-line px-3 text-[13px] outline-none focus:border-frost"
          />
          <label className="flex items-start gap-3 text-[13px] text-ash">
            <input
              type="checkbox"
              checked={ok}
              onChange={(e) => setOk(e.target.checked)}
              className="mt-1 accent-volcanic"
            />
            Client has signed written authorization for defensive IR on systems they own.
          </label>
          {err ? <div className="text-[13px] text-volcanic">{err}</div> : null}
          <button
            type="submit"
            disabled={busy}
            className="h-11 bg-volcanic text-frost text-[13px] uppercase tracking-[0.08em] disabled:opacity-40"
          >
            Open case
          </button>
        </form>
      </div>
    </div>
  );
}
