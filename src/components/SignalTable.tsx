import Link from "next/link";
import { padIndex } from "@/lib/id";
import { SOURCE_META } from "@/lib/sources";
import { age, conf, fmtTime } from "@/lib/format";
import type { Signal } from "@/lib/types";
import { StatusPill, severityTone } from "./StatusPill";

export function SignalTable({
  items,
  start = 1,
}: {
  items: Signal[];
  start?: number;
}) {
  if (items.length === 0) {
    return (
      <div className="border border-line rounded-[6px] px-5 py-10 text-[13px] text-smoke">
        No signals yet. Kick ingest from the top bar.
      </div>
    );
  }
  return (
    <div className="border border-line rounded-[6px] overflow-x-auto">
      <div className="min-w-[980px]">
        <div className="grid grid-cols-[36px_140px_78px_128px_56px_88px_1fr_56px_48px] gap-3 px-4 py-2 text-[10px] uppercase tracking-[0.06em] text-smoke border-b border-line">
          <span>#</span>
          <span>Id</span>
          <span>Utc</span>
          <span>Source</span>
          <span>Conf</span>
          <span>Sev</span>
          <span>Title</span>
          <span>Watch</span>
          <span>Age</span>
        </div>
        {items.map((s, i) => (
          <Link
            key={s.id}
            href={`/signals/${s.id}`}
            className="grid grid-cols-[36px_140px_78px_128px_56px_88px_1fr_56px_48px] gap-3 px-4 py-2.5 border-t border-line first:border-t-0 hover:bg-graphite items-center"
          >
            <span className="font-mono text-[12px] text-smoke">
              {padIndex(start + i)}
            </span>
            <span className="font-mono text-[12px] text-frost">{s.id}</span>
            <span className="font-mono text-[12px] text-smoke">
              {fmtTime(s.publishedAt)}
            </span>
            <span className="text-[12px] text-ash">{SOURCE_META[s.source].label}</span>
            <span className="font-mono text-[12px] text-smoke">{conf(s.confidence)}</span>
            <StatusPill tone={severityTone(s.severity)} label={s.severity} />
            <span className="text-[13px] text-frost truncate">{s.title}</span>
            <span className="font-mono text-[12px] text-smoke">
              {s.matchedWatchIds.length ? `×${s.matchedWatchIds.length}` : "—"}
            </span>
            <span className="font-mono text-[12px] text-slate">{age(s.publishedAt)}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
