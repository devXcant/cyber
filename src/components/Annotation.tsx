import { padIndex } from "@/lib/id";

export function SectionRule({
  index,
  label,
  extra,
}: {
  index: number;
  label: string;
  extra?: React.ReactNode;
}) {
  return (
    <div className="border-t border-line pt-3 mb-5 flex items-end justify-between gap-4">
      <div className="flex items-baseline gap-4">
        <span className="font-mono text-[13px] text-frost tracking-[0.04em]">
          {padIndex(index)}
        </span>
        <span className="text-[12px] uppercase tracking-[0.08em] text-frost">
          {label}
        </span>
      </div>
      {extra ? <div className="text-[12px] text-smoke">{extra}</div> : null}
    </div>
  );
}

export function Hairline() {
  return <div className="h-px w-full bg-line" />;
}
