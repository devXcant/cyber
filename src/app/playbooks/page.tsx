"use client";

import { useEffect, useState } from "react";
import { PageIntro } from "@/components/PageIntro";
import { SectionRule } from "@/components/Annotation";
import { getPlaybooks } from "@/lib/client";
import { padIndex } from "@/lib/id";
import type { Playbook } from "@/lib/types";

export default function PlaybooksPage() {
  const [items, setItems] = useState<Playbook[]>([]);

  useEffect(() => {
    getPlaybooks()
      .then((r) => setItems(r.items))
      .catch(() => undefined);
  }, []);

  return (
    <div className="px-4 md:px-8 py-8 max-w-[880px]">
      <PageIntro
        kicker="Playbooks"
        title="How we contain after the key"
        body="These are the defensive steps Operator follows. No exploit paths. A case picks a book from the signal, then you run the steps after the host grants access."
      />
      <SectionRule index={1} label="Books" extra="defensive only" />
      {items.map((pb, i) => (
        <article key={pb.id} className="mb-12">
          <SectionRule index={i + 2} label={pb.name} extra={pb.family} />
          <p className="text-[15px] text-ash font-normal max-w-[560px]">{pb.summary}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {pb.triggers.map((t) => (
              <span key={t} className="border border-line px-2 py-1 text-[11px] uppercase tracking-[0.08em] text-smoke">
                {t}
              </span>
            ))}
          </div>
          <ol className="mt-6 space-y-5">
            {pb.steps.map((step, n) => (
              <li key={step.title} className="border-t border-line pt-3 flex gap-4">
                <span className="font-mono text-[13px]">{padIndex(n + 1)}</span>
                <div>
                  <div className="text-[12px] uppercase tracking-[0.08em]">{step.title}</div>
                  <p className="mt-2 text-[15px] leading-[1.5] text-ash font-normal max-w-[560px]">
                    {step.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </article>
      ))}
    </div>
  );
}
