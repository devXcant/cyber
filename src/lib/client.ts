import type { OperatorState } from "./operator";
import type {
  Engagement,
  IngestRun,
  Playbook,
  Pulse,
  Signal,
  WatchItem,
} from "./types";

export async function json<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
  const res = await fetch(input, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? res.statusText);
  }
  return res.json() as Promise<T>;
}

export function getPulse() {
  return json<Pulse>("/api/pulse");
}

export function postIngest(force = false) {
  return json<IngestRun>("/api/ingest", {
    method: "POST",
    body: JSON.stringify({ force }),
  });
}

export function getSignals(params: string) {
  return json<{ total: number; items: Signal[] }>(`/api/signals${params}`);
}

export function getSignal(id: string) {
  return json<{
    signal: Signal;
    watch: WatchItem[];
    playbook: Playbook;
    fee: number;
  }>(`/api/signals/${id}`);
}

export function getWatch() {
  return json<{ items: WatchItem[]; hits: Signal[] }>("/api/watch");
}

export function addWatch(body: {
  kind: string;
  name: string;
  aliases?: string;
  notes?: string;
}) {
  return json<WatchItem>("/api/watch", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function patchWatch(id: string, body: { status?: string; notes?: string }) {
  return json<WatchItem>(`/api/watch/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function getEngagements() {
  return json<{ items: Engagement[] }>("/api/engagements");
}

export function createEngagement(body: {
  client: string;
  sector?: string;
  signalId?: string;
  ransomAskUsd?: number | null;
  authorized?: boolean;
  notes?: string;
}) {
  return json<Engagement>("/api/engagements", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function getEngagement(id: string) {
  return json<{
    engagement: Engagement;
    signals: Signal[];
    playbook: Playbook | null;
  }>(`/api/engagements/${id}`);
}

export function patchEngagement(id: string, body: Record<string, unknown>) {
  return json<Engagement>(`/api/engagements/${id}`, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function getPlaybooks() {
  return json<{ items: Playbook[] }>("/api/playbooks");
}

export function operator(
  action: "peek" | "plant" | "request" | "grant" | "assess" | "contain",
  key?: string,
) {
  return json<OperatorState>("/api/operator", {
    method: "POST",
    body: JSON.stringify({ action, key }),
  });
}

export function operatorLine(line: string) {
  return json<OperatorState>("/api/operator", {
    method: "POST",
    body: JSON.stringify({ line }),
  });
}

export type ShellView = {
  id: string;
  cwd: string;
  lines: { stream: "in" | "out" | "err"; text: string }[];
};

export function openTerminal() {
  return json<ShellView>("/api/shell", { method: "POST", body: JSON.stringify({ fresh: true }) });
}

export function runTerminal(id: string, command: string) {
  return json<ShellView>("/api/shell", {
    method: "POST",
    body: JSON.stringify({ id, command }),
  });
}

export function getHostKey() {
  return json<{
    callsign: string;
    hostname: string;
    phase: string;
    releaseKey: string | null;
    granted: boolean;
  }>("/api/host");
}
