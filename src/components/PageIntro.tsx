export function PageIntro({
  kicker,
  title,
  body,
}: {
  kicker: string;
  title: string;
  body: string;
}) {
  return (
    <div className="mb-8 max-w-[720px]">
      <div className="text-[11px] uppercase tracking-[0.08em] text-smoke">{kicker}</div>
      <h1 className="mt-2 text-[28px] leading-[1.2] tracking-[-0.03em] font-light">{title}</h1>
      <p className="mt-3 text-[14px] leading-[1.55] text-ash font-normal">{body}</p>
    </div>
  );
}
