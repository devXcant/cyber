"use client";

import { useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";
import { getHostKey } from "@/lib/client";

export default function HostPage() {
  const [card, setCard] = useState<{
    callsign: string;
    hostname: string;
    phase: string;
    releaseKey: string | null;
    granted: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let live = true;
    const pull = () => {
      getHostKey()
        .then((next) => {
          if (live) setCard(next);
        })
        .catch(() => undefined);
    };
    pull();
    const t = setInterval(pull, 2000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, []);

  const copy = async () => {
    if (!card?.releaseKey) return;
    await navigator.clipboard.writeText(card.releaseKey);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="px-4 md:px-8 py-8 max-w-[720px]">
      <PageIntro
        kicker="LAB · not a production grant"
        title={`${card?.callsign ?? "ayor"} · ${card?.hostname ?? "binding"}`}
        body="Lab-only stand-in for the IdP-down path. The key is not a signed AuthorizationGrant. This page requires a signed-in owner, admin, or operator. Unauthenticated GET is closed."
      />
      <div className="border border-line px-6 py-8">
        <div className="text-[11px] uppercase tracking-[0.08em] text-smoke">One-time release key</div>
        {card?.granted ? (
          <div className="mt-4 text-[18px] text-status-active">Access is open. The key was burned.</div>
        ) : card?.releaseKey ? (
          <button
            type="button"
            onClick={copy}
            className="mt-4 block text-left"
            title="Click to copy"
          >
            <div className="font-mono text-[36px] tracking-[0.14em] text-frost hover:text-volcanic">
              {card.releaseKey}
            </div>
            <div className="mt-2 text-[12px] text-smoke">
              {copied ? "Copied. Paste it in Operator." : "Click to copy"}
            </div>
          </button>
        ) : (
          <div className="mt-4 text-[15px] text-smoke">
            No request yet. In Operator type <span className="text-frost font-mono">plant</span> then{" "}
            <span className="text-frost font-mono">request</span>. Phase is {card?.phase ?? "…"}.
          </div>
        )}
      </div>
    </div>
  );
}
