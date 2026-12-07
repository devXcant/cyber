import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { getSnapshot } from "./store";
import {
  assess,
  contain,
  grantAccess,
  peek,
  plantCanary,
  requestAccess,
} from "./operator";

export type ShellLine = { stream: "in" | "out" | "err"; text: string };

export type ShellSession = {
  id: string;
  cwd: string;
  lines: ShellLine[];
};

type Disk = {
  sessions: Record<string, ShellSession>;
  files: Record<string, string>;
};

const FILE = path.join(process.cwd(), "data", "vfs.json");

const STARTER: Record<string, string> = {
  "/home/readme":
    "Cinder workspace. This disk is Cinder's, not your laptop.\nCommands: ls  cd  cat  pwd  help  plant  request  grant <key>  assess  contain  status",
  "/lab/note": "Lab sandbox. plant writes a canary here. contain moves it to /quarantine.",
};

function load(): Disk {
  try {
    const parsed = JSON.parse(fs.readFileSync(FILE, "utf8")) as Disk;
    if (!parsed.sessions || !parsed.files) throw new Error("bad");
    return parsed;
  } catch {
    return { sessions: {}, files: { ...STARTER } };
  }
}

function save(disk: Disk) {
  const dir = path.dirname(FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(disk, null, 2));
}

function norm(cwd: string, input: string): string {
  const raw = input.startsWith("/") ? input : path.posix.join(cwd, input);
  const cleaned = path.posix.normalize(raw);
  return cleaned === "/" ? "/" : cleaned.replace(/\/$/, "");
}

function listDir(files: Record<string, string>, cwd: string): string[] {
  const prefix = cwd === "/" ? "/" : `${cwd}/`;
  const names = new Set<string>();
  for (const key of Object.keys(files)) {
    if (cwd === "/" && key.startsWith("/")) {
      const rest = key.slice(1);
      names.add(rest.split("/")[0] ?? "");
    } else if (key.startsWith(prefix)) {
      const rest = key.slice(prefix.length);
      if (rest) names.add(rest.split("/")[0] ?? "");
    }
  }
  return [...names].filter(Boolean).sort();
}

function syncLive(files: Record<string, string>) {
  const snap = getSnapshot();
  const op = peek();
  files["/intel/latest"] = snap.signals
    .slice(0, 12)
    .map((s) => `${s.severity.padEnd(8)} ${s.id}  ${s.title}`)
    .join("\n");
  files["/watch/list"] = snap.watch
    .map((w) => `${w.status}  ${w.kind.padEnd(8)}  ${w.name}  hits ${w.matchCount}`)
    .join("\n");
  files["/cases/list"] =
    snap.engagements
      .map((e) => `${e.status}  ${e.id}  ${e.client}  ${e.cinderFeeUsd}`)
      .join("\n") || "(no cases)";
  files["/host/status"] = [
    `callsign ${op.callsign}`,
    `hostname ${op.hostname}`,
    `phase ${op.phase}`,
    `granted ${op.grantedAt ? "yes" : "no"}`,
    `key ${op.releaseKey ? "issued — see Host screen" : "none"}`,
  ].join("\n");
  if (op.findings.length) {
    files["/lab/findings"] = op.findings.map((f) => `${f.id}  ${f.title}  ${f.detail}`).join("\n");
  }
}

export function openShell(): ShellSession {
  const disk = load();
  const session: ShellSession = {
    id: randomUUID().slice(0, 8),
    cwd: "/home",
    lines: [
      { stream: "out", text: "cinder fs  ·  type help" },
      { stream: "out", text: "this disk is Cinder storage, not your laptop" },
    ],
  };
  disk.sessions[session.id] = session;
  save(disk);
  return session;
}

export function getShell(id: string): ShellSession | null {
  return load().sessions[id] ?? null;
}

export async function runShell(id: string, command: string): Promise<ShellSession> {
  const disk = load();
  const session = disk.sessions[id] ?? openShell();
  const cmd = command.trim();
  session.lines.push({ stream: "in", text: cmd });
  if (!cmd) {
    disk.sessions[session.id] = session;
    save(disk);
    return session;
  }

  syncLive(disk.files);
  const normalized = /^CIN-[A-Z0-9]{8}$/i.test(cmd) ? `grant ${cmd.toUpperCase()}` : cmd;
  const [word, ...rest] = normalized.split(/\s+/);
  const arg = rest.join(" ");

  const out = (text: string, stream: ShellLine["stream"] = "out") => {
    session.lines.push({ stream, text });
  };

  try {
    if (word === "help") {
      out("ls  cd <dir>  cat <file>  pwd  clear");
      out("plant  request  grant <key>  assess  contain  status");
    } else if (word === "pwd") {
      out(session.cwd);
    } else if (word === "ls") {
      const target = arg ? norm(session.cwd, arg) : session.cwd;
      const names = listDir(disk.files, target);
      out(names.length ? names.join("  ") : "(empty)");
    } else if (word === "cd") {
      const next = arg ? norm(session.cwd, arg) : "/home";
      if (next === "/" || listDir(disk.files, next).length || disk.files[next]) {
        session.cwd = next === "/" ? "/" : next;
      } else {
        out(`cd: ${arg}: no such directory`, "err");
      }
    } else if (word === "cat") {
      if (!arg) out("cat: missing file", "err");
      else {
        const file = norm(session.cwd, arg);
        if (disk.files[file]) out(disk.files[file]);
        else out(`cat: ${arg}: no such file`, "err");
      }
    } else if (word === "clear") {
      session.lines = [];
    } else if (word === "status" || word === "peek") {
      const state = peek();
      out(`phase ${state.phase}  granted ${state.grantedAt ? "yes" : "no"}`);
    } else if (word === "plant") {
      const state = plantCanary();
      disk.files["/lab/canary"] = `planted ${state.updatedAt}\n${state.findings.map((f) => f.detail).join("\n")}`;
      out(`phase ${state.phase}  canary in /lab`);
    } else if (word === "request") {
      const state = requestAccess();
      out(state.releaseKey ? "key issued — open Host and click the key to copy" : `phase ${state.phase}`);
    } else if (word === "grant") {
      const key = arg.toUpperCase();
      const state = grantAccess(key);
      out(state.grantedAt ? "access open" : "grant failed — check Host for the current key");
    } else if (word === "assess") {
      const state = await assess();
      out(state.grantedAt ? `findings ${state.findings.length}` : "assess blocked — grant first");
      if (state.findings.length) {
        out(state.findings.map((f) => `${f.id}  ${f.title}`).join("\n"));
      }
    } else if (word === "contain") {
      const state = await contain();
      if (disk.files["/lab/canary"]) {
        disk.files[`/quarantine/canary-${Date.now()}`] = disk.files["/lab/canary"];
        delete disk.files["/lab/canary"];
      }
      out(`phase ${state.phase}`);
    } else {
      out(`unknown: ${word}  — type help`, "err");
    }
  } catch (err) {
    out(err instanceof Error ? err.message : "failed", "err");
  }

  session.lines = session.lines.slice(-240);
  disk.sessions[session.id] = session;
  save(disk);
  return session;
}
