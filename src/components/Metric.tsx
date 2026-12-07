export function Metric({
  index,
  label,
  value,
  hint,
}: {
  index: string;
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <div className="border border-line rounded-[6px] bg-carbon px-5 py-5">
      <div className="flex items-baseline justify-between mb-6">
        <span className="font-mono text-[12px] text-smoke tracking-[0.06em]">{index}</span>
        <span className="text-[11px] uppercase tracking-[0.08em] text-smoke">{label}</span>
      </div>
      <div className="text-[34px] leading-none tracking-[-0.03em] text-frost">{value}</div>
      {hint ? <div className="mt-3 text-[12px] text-smoke tracking-[0.04em]">{hint}</div> : null}
    </div>
  );
}
