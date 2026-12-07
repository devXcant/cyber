import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);
const ROOT = path.join(process.cwd(), "data", "lab");
const STATE = path.join(process.cwd(), "data", "operator.json");
const MARKER = path.join(ROOT, "implant-marker.txt");
const PIDFILE = path.join(ROOT, "canary.pid");
const QUAR = path.join(ROOT, "quarantine");
const CANARY = "cinder-lab-canary";

export type Phase =
  | "watching"
  | "suspected"
  | "requested"
  | "granted"
  | "containing"
  | "contained";

export type LogLine = {
  at: string;
  stream: "agent" | "host" | "sys";
  text: string;
};

export type Finding = {
  id: string;
  kind: "process" | "marker" | "listener" | "identity";
  title: string;
  detail: string;
  pid?: number;
};

export type OperatorState = {
  callsign: string;
  hostname: string;
  platform: string;
  phase: Phase;
  grantedAt: string | null;
  releaseKey: string | null;
  findings: Finding[];
  log: LogLine[];
  updatedAt: string;
};

function ensure() {
  fs.mkdirSync(ROOT, { recursive: true });
  fs.mkdirSync(QUAR, { recursive: true });
}

function hostBits() {
  return {
    callsign: "ayor",
    hostname: os.hostname(),
    platform: `${os.platform()} ${os.release()}`,
  };
}

function fresh(): OperatorState {
  return {
    ...hostBits(),
    phase: "watching",
    grantedAt: null,
    releaseKey: null,
    findings: [],
    log: [],
    updatedAt: new Date().toISOString(),
  };
}

export function readState(): OperatorState {
  try {
    const parsed = JSON.parse(fs.readFileSync(STATE, "utf8")) as OperatorState;
    return { ...fresh(), ...parsed, ...hostBits() };
  } catch {
    return fresh();
  }
}

function writeState(state: OperatorState) {
  ensure();
  state.log = state.log.slice(-180);
  state.updatedAt = new Date().toISOString();
  fs.writeFileSync(STATE, JSON.stringify(state, null, 2));
}

function push(state: OperatorState, stream: LogLine["stream"], text: string) {
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    state.log.push({ at: new Date().toISOString(), stream, text: line });
  }
}

async function run(state: OperatorState, cmd: string, args: string[]): Promise<string> {
  push(state, "agent", `$ ${cmd} ${args.join(" ")}`.trim());
  try {
    const { stdout, stderr } = await exec(cmd, args, { timeout: 8000, maxBuffer: 1_000_000 });
    const out = `${stdout}${stderr}`.trim();
    if (out) push(state, "host", out.slice(0, 4000));
    else push(state, "host", "(empty)");
    return stdout;
  } catch (err) {
    const message = err instanceof Error ? err.message : "command failed";
    push(state, "sys", message.split("\n")[0] ?? "command failed");
    return "";
  }
}

function canaryAlive(): { pid: number | null; command: string } {
  if (!fs.existsSync(PIDFILE)) return { pid: null, command: "" };
  const pid = Number(fs.readFileSync(PIDFILE, "utf8").trim());
  if (!Number.isInteger(pid) || pid <= 0) return { pid: null, command: "" };
  try {
    process.kill(pid, 0);
  } catch {
    return { pid: null, command: "" };
  }
  return { pid, command: CANARY };
}

function markerPresent(): boolean {
  return fs.existsSync(MARKER);
}

export function plantCanary(): OperatorState {
  ensure();
  const state = readState();
  const existing = canaryAlive();
  if (existing.pid) {
    push(state, "sys", `canary already live pid ${existing.pid}`);
    writeState(state);
    return state;
  }
  const child = spawn("/bin/bash", ["-c", `exec -a ${CANARY} sleep 999999`], {
    detached: true,
    stdio: "ignore",
  });
  child.unref();
  if (!child.pid) {
    push(state, "sys", "failed to spawn canary");
    writeState(state);
    return state;
  }
  fs.writeFileSync(PIDFILE, String(child.pid));
  fs.writeFileSync(
    MARKER,
    `CINDER_LAB_MARKER\nhost=${os.hostname()}\npid=${child.pid}\nplanted=${new Date().toISOString()}\n`,
  );
  push(state, "sys", `lab canary planted pid ${child.pid}`);
  push(state, "sys", "marker written data/lab/implant-marker.txt");
  state.phase = state.grantedAt ? "granted" : "suspected";
  writeState(state);
  return peek();
}

export function peek(): OperatorState {
  const state = readState();
  const live = canaryAlive();
  const marker = markerPresent();
  const suspected = Boolean(live.pid) || marker;
  state.findings = [];
  if (live.pid) {
    state.findings.push({
      id: "F-01",
      kind: "process",
      title: "Lab canary process",
      detail: `${CANARY} pid ${live.pid}`,
      pid: live.pid,
    });
  }
  if (marker) {
    state.findings.push({
      id: "F-02",
      kind: "marker",
      title: "Implant marker on disk",
      detail: "data/lab/implant-marker.txt",
    });
  }
  if (!state.grantedAt) {
    state.phase = suspected ? (state.phase === "requested" ? "requested" : "suspected") : "watching";
  } else if (state.phase !== "containing") {
    state.phase = suspected ? "granted" : "contained";
  }
  writeState(state);
  return state;
}

export function requestAccess(): OperatorState {
  const state = peek();
  if (state.grantedAt) {
    push(state, "sys", "access already granted — key was burned");
    writeState(state);
    return state;
  }
  if (state.phase === "watching") {
    push(state, "sys", "no suspicion on host — request held");
    writeState(state);
    return state;
  }
  if (state.phase === "requested" && state.releaseKey) {
    push(state, "sys", "key already issued — read it on the host screen, then grant <key>");
    writeState(state);
    return state;
  }
  state.phase = "requested";
  state.releaseKey = randKey();
  push(state, "agent", `request access → ${state.callsign} (${state.hostname})`);
  push(state, "sys", "release key is on the host screen — it is not emailed");
  push(state, "sys", "operator: grant <key>");
  writeState(state);
  return state;
}

function randKey(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "CIN-";
  for (let i = 0; i < 8; i += 1) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

export function grantAccess(key: string): OperatorState {
  const state = readState();
  const given = key.trim().toUpperCase();
  if (!state.releaseKey) {
    push(state, "sys", "no release key outstanding — request access first");
    writeState(state);
    return state;
  }
  if (given !== state.releaseKey) {
    push(state, "sys", "release key rejected");
    writeState(state);
    return state;
  }
  state.grantedAt = new Date().toISOString();
  state.releaseKey = null;
  state.phase = "granted";
  push(state, "sys", `access granted by ${state.callsign}`);
  push(state, "agent", "operator unlocked — containment commands allowed");
  writeState(state);
  return state;
}

export function note(text: string): OperatorState {
  const state = readState();
  push(state, "sys", text);
  writeState(state);
  return state;
}

export function redact(state: OperatorState): OperatorState {
  return { ...state, releaseKey: state.releaseKey ? "issued" : null };
}

export async function assess(): Promise<OperatorState> {
  const state = peek();
  if (!state.grantedAt) {
    push(state, "sys", "assess blocked — host has not granted access");
    writeState(state);
    return state;
  }
  state.phase = "granted";
  push(state, "agent", `session open on ${state.hostname}`);
  state.findings.push({
    id: "F-00",
    kind: "identity",
    title: "Host identity",
    detail: `${os.userInfo().username} @ ${state.hostname} · ${state.platform}`,
  });
  const ps = await run(state, "ps", ["-axo", "pid=,command="]);
  const hit = ps
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.includes(CANARY));
  if (hit) {
    const pid = Number(hit.split(/\s+/)[0]);
    const already = state.findings.some((f) => f.pid === pid);
    if (!already && Number.isInteger(pid)) {
      state.findings.unshift({
        id: "F-01",
        kind: "process",
        title: "Lab canary process",
        detail: hit.slice(0, 180),
        pid,
      });
    }
  }
  await run(state, "lsof", ["-nP", "-iTCP", "-sTCP:LISTEN"]);
  push(state, "sys", "listeners logged — only the lab canary is treated as the implant");
  writeState(state);
  return state;
}

export async function contain(): Promise<OperatorState> {
  const state = peek();
  if (!state.grantedAt) {
    push(state, "sys", "contain blocked — host has not granted access");
    writeState(state);
    return state;
  }
  state.phase = "containing";
  push(state, "agent", "containment start");
  writeState(state);

  const live = canaryAlive();
  if (live.pid) {
    const check = await run(state, "ps", ["-p", String(live.pid), "-o", "command="]);
    if (!check.includes(CANARY) && !check.includes("sleep")) {
      push(state, "sys", `refuse kill ${live.pid} — command is not the lab canary`);
    } else {
      try {
        process.kill(live.pid, "SIGTERM");
        push(state, "agent", `kill -TERM ${live.pid}`);
        push(state, "host", `terminated ${CANARY}`);
      } catch (err) {
        push(state, "sys", err instanceof Error ? err.message : "kill failed");
      }
    }
  } else {
    push(state, "sys", "no canary pid to stop");
  }
  if (fs.existsSync(PIDFILE)) fs.unlinkSync(PIDFILE);

  if (fs.existsSync(MARKER)) {
    const dest = path.join(QUAR, `implant-marker-${Date.now()}.txt`);
    fs.renameSync(MARKER, dest);
    push(state, "agent", `mv implant-marker → quarantine`);
    push(state, "host", dest);
  }

  const after = peek();
  after.grantedAt = state.grantedAt;
  after.log = state.log;
  after.phase = canaryAlive().pid || markerPresent() ? "granted" : "contained";
  if (after.phase === "contained") {
    push(after, "sys", "host hold — lab implant stopped, marker quarantined");
  }
  writeState(after);
  return after;
}
