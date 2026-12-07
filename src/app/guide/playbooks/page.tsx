"use client";

import { useEffect, useState } from "react";
import { getPlaybooks } from "@/lib/client";
import { padIndex } from "@/lib/id";
import type { Playbook } from "@/lib/types";

export default function GuidePlaybooksPage() {
  const [items, setItems] = useState<Playbook[]>([]);

  useEffect(() => {
    getPlaybooks()
      .then((r) => setItems(r.items))
      .catch(() => undefined);
  }, []);

  return (
    <div>
      <h1 className="text-[34px] font-light tracking-[-0.03em]">Playbooks</h1>
      <p className="mt-3 text-[16px] text-[#3d3a33] max-w-[560px]">
        Defensive containment after the owner allows access. These books used to sit in the desk
        sidebar. They live here now.
      </p>
      {items.map((pb) => (
        <article key={pb.id} className="mt-12 border-t border-[#d6d0c4] pt-8">
          <div className="text-[11px] uppercase tracking-[0.1em] text-[#7a7468]">{pb.family}</div>
          <h2 className="mt-2 text-[24px] font-light">{pb.name}</h2>
          <p className="mt-3 text-[15px] text-[#3d3a33] max-w-[560px]">{pb.summary}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {pb.triggers.map((t) => (
              <span key={t} className="border border-[#d6d0c4] px-2 py-1 text-[11px] uppercase tracking-[0.08em]">
                {t}
              </span>
            ))}
          </div>
          <ol className="mt-6 space-y-5">
            {pb.steps.map((step, n) => (
              <li key={step.title} className="flex gap-4">
                <span className="font-mono text-[13px] text-[#7a7468]">{padIndex(n + 1)}</span>
                <div>
                  <div className="text-[13px] uppercase tracking-[0.08em]">{step.title}</div>
                  <p className="mt-2 text-[15px] leading-[1.5] text-[#3d3a33] max-w-[560px]">{step.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </article>
      ))}
    </div>
  );
}
