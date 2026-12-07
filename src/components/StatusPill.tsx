type Tone = "active" | "running" | "compiling" | "scanning" | "idle" | "critical" | "closed";

const TONE: Record<Tone, string> = {
  active: "text-status-active",
  running: "text-status-running",
  compiling: "text-status-compiling",
  scanning: "text-status-scanning",
  idle: "text-smoke",
  critical: "text-volcanic",
  closed: "text-slate",
};

const DOT: Record<Tone, string> = {
  active: "bg-status-active",
  running: "bg-status-running",
  compiling: "bg-status-compiling",
  scanning: "bg-status-scanning",
  idle: "bg-slate",
  critical: "bg-volcanic",
  closed: "bg-slate",
};

export function StatusPill({
  tone,
  label,
}: {
  tone: Tone;
  label: string;
}) {
  return (
    <span className={`inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.05em] ${TONE[tone]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${DOT[tone]}`} />
      {label}
    </span>
  );
}

export function severityTone(sev: string): Tone {
  if (sev === "critical") return "critical";
  if (sev === "high") return "compiling";
  if (sev === "medium") return "running";
  return "idle";
}

export function stepTone(status: string): Tone {
  if (status === "running") return "running";
  if (status === "done") return "active";
  if (status === "blocked") return "critical";
  return "idle";
}

export function ingestTone(status: string): Tone {
  if (status === "scanning") return "scanning";
  if (status === "running") return "running";
  if (status === "compiling") return "compiling";
  if (status === "done") return "active";
  if (status === "failed") return "critical";
  return "idle";
}
