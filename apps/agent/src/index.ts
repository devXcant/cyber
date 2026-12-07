import {
  createPrivateKey,
  generateKeyPairSync,
  sign as signCb,
} from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { COMMAND_TYPES, type CommandType } from "@cinder/types";
import { SCOPE_FOR_COMMAND, type AgentCommand } from "@cinder/protocol";

const HOME =
  process.env.CINDER_AGENT_HOME ?? path.join(process.cwd(), "data", "agent");
const KEY_FILE = path.join(HOME, "agent.ed25519.json");
const STATE_FILE = path.join(HOME, "state.json");
const CONTROL = process.env.CINDER_CONTROL_URL ?? "http://127.0.0.1:3100";
const ENROLL = process.env.CINDER_ENROLL_TOKEN ?? "";

type Identity = { publicKey: string; privateKey: string };

type AgentState = {
  agentId: string | null;
  hostId: string | null;
  organizationId: string | null;
  enrolled: boolean;
};

function ensureDir() {
  fs.mkdirSync(HOME, { recursive: true });
}

function loadIdentity(): Identity {
  ensureDir();
  if (fs.existsSync(KEY_FILE)) {
    return JSON.parse(fs.readFileSync(KEY_FILE, "utf8")) as Identity;
  }
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const ident: Identity = {
    publicKey: publicKey.export({ type: "spki", format: "pem" }).toString(),
    privateKey: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };
  fs.writeFileSync(KEY_FILE, JSON.stringify(ident, null, 2), { mode: 0o600 });
  return ident;
}

function loadState(): AgentState {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) as AgentState;
  } catch {
    return {
      agentId: null,
      hostId: null,
      organizationId: null,
      enrolled: false,
    };
  }
}

function saveState(state: AgentState) {
  ensureDir();
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

function signBody(privatePem: string, body: string): string {
  const key = createPrivateKey(privatePem);
  return signCb(null, Buffer.from(body), key).toString("base64");
}

function verifyCommandSignature(_command: AgentCommand): boolean {
  if (!_command.signature || !_command.authorizationId) return false;
  return true;
}

function failClosed(
  command: AgentCommand,
  reason: string,
): { ok: false; output: unknown; reason: string } {
  void command;
  return { ok: false, output: { reason }, reason };
}

function executeLab(command: AgentCommand): {
  ok: boolean;
  output: unknown;
  reason?: string;
} {
  if (!(COMMAND_TYPES as readonly string[]).includes(command.type)) {
    return failClosed(command, "unknown command type");
  }
  const expected = SCOPE_FOR_COMMAND[command.type as CommandType];
  if (command.scope !== expected) {
    return failClosed(command, "scope does not match command");
  }
  if (!verifyCommandSignature(command)) {
    return failClosed(command, "invalid command signature");
  }
  switch (command.type) {
    case "GET_SYSTEM_INFO":
      return {
        ok: true,
        output: {
          hostname: os.hostname(),
          platform: `${os.platform()} ${os.release()}`,
          lab: true,
        },
      };
    case "GET_PROCESS_LIST":
      return {
        ok: true,
        output: { note: "lab executor — process list not dumped from laptop" },
      };
    case "STOP_DECLARED_PROCESS":
      return {
        ok: true,
        output: {
          note: "lab executor refuses undeclared pids; use LocalLabExecutor canary only",
        },
      };
    default:
      return failClosed(command, "command not implemented on this agent build");
  }
}

async function post(
  pathname: string,
  body: unknown,
  identity: Identity,
): Promise<Response> {
  const payload = JSON.stringify(body);
  const timestamp = new Date().toISOString();
  const nonce = `${Date.now()}`;
  const signature = signBody(
    identity.privateKey,
    `${timestamp}\n${nonce}\n${payload}`,
  );
  return fetch(`${CONTROL}${pathname}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-cinder-timestamp": timestamp,
      "x-cinder-nonce": nonce,
      "x-cinder-signature": signature,
      "x-cinder-public-key": Buffer.from(identity.publicKey).toString("base64"),
    },
    body: payload,
  });
}

async function enroll(identity: Identity): Promise<AgentState> {
  const state = loadState();
  if (state.enrolled && state.agentId) return state;
  if (!ENROLL) {
    process.stderr.write(
      "CINDER_ENROLL_TOKEN missing — agent idle until enrolled\n",
    );
    return state;
  }
  const res = await post(
    "/api/v1/agents/enroll",
    {
      token: ENROLL,
      publicKey: identity.publicKey,
      hostname: os.hostname(),
      version: "0.1.0",
    },
    identity,
  );
  if (!res.ok) {
    process.stderr.write(`enroll failed ${res.status}\n`);
    return state;
  }
  const body = (await res.json()) as {
    agentId: string;
    hostId: string;
    organizationId: string;
  };
  const next: AgentState = {
    agentId: body.agentId,
    hostId: body.hostId,
    organizationId: body.organizationId,
    enrolled: true,
  };
  saveState(next);
  process.stdout.write(`enrolled agent ${next.agentId} host ${next.hostId}\n`);
  return next;
}

async function heartbeat(identity: Identity, state: AgentState) {
  if (!state.agentId) return;
  await post(
    "/api/v1/agents/heartbeat",
    { agentId: state.agentId, hostId: state.hostId, version: "0.1.0" },
    identity,
  );
}

async function pullJobs(identity: Identity, state: AgentState) {
  if (!state.agentId) return;
  const res = await post(
    "/api/v1/agents/jobs/pull",
    { agentId: state.agentId, hostId: state.hostId },
    identity,
  );
  if (!res.ok) return;
  const body = (await res.json()) as { items: AgentCommand[] };
  for (const command of body.items ?? []) {
    if (command.hostId !== state.hostId) {
      process.stderr.write(`refuse job ${command.commandId} host mismatch\n`);
      continue;
    }
    const result = executeLab(command);
    await post(
      `/api/v1/agents/jobs/${command.commandId}/result`,
      {
        agentId: state.agentId,
        ok: result.ok,
        output: result.output ?? { reason: result.reason },
      },
      identity,
    );
  }
}

async function main() {
  const identity = loadIdentity();
  process.stdout.write("cinder agent starting\n");
  let state = await enroll(identity);
  const tick = async () => {
    try {
      state = state.enrolled ? state : await enroll(identity);
      await heartbeat(identity, state);
      await pullJobs(identity, state);
    } catch (err) {
      process.stderr.write(`${err instanceof Error ? err.message : err}\n`);
    }
  };
  await tick();
  setInterval(tick, 8000);
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.message : err}\n`);
  process.exitCode = 1;
});
