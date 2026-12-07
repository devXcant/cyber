import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Scope } from "@cinder/types";

const KEY_DIR = path.join(process.cwd(), "data", "control");
const KEY_FILE = path.join(KEY_DIR, "grant.ed25519.json");

type PlaneKey = { publicKey: string; privateKey: string };

function loadPlaneKey(): PlaneKey {
  if (fs.existsSync(KEY_FILE)) {
    return JSON.parse(fs.readFileSync(KEY_FILE, "utf8")) as PlaneKey;
  }
  fs.mkdirSync(KEY_DIR, { recursive: true });
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const ident: PlaneKey = {
    publicKey: publicKey.export({ type: "spki", format: "pem" }).toString(),
    privateKey: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
  };
  fs.writeFileSync(KEY_FILE, JSON.stringify(ident, null, 2), { mode: 0o600 });
  return ident;
}

export type GrantPayload = {
  id: string;
  organizationId: string;
  caseId: string;
  incidentId: string;
  hostId: string;
  approvedBy: string;
  expiresAt: string;
  scopes: Scope[];
  nonce: string;
  kind: "standard" | "emergency";
  reason: string;
};

export function canonicalGrant(payload: GrantPayload): string {
  return JSON.stringify({
    id: payload.id,
    organizationId: payload.organizationId,
    caseId: payload.caseId,
    incidentId: payload.incidentId,
    hostId: payload.hostId,
    approvedBy: payload.approvedBy,
    expiresAt: payload.expiresAt,
    scopes: [...payload.scopes].sort(),
    nonce: payload.nonce,
    kind: payload.kind,
    reason: payload.reason,
  });
}

export function signGrant(payload: GrantPayload): string {
  const key = createPrivateKey(loadPlaneKey().privateKey);
  return sign(null, Buffer.from(canonicalGrant(payload)), key).toString("base64");
}

export function verifyGrant(payload: GrantPayload, signature: string): boolean {
  try {
    const key = createPublicKey(loadPlaneKey().publicKey);
    return verify(null, Buffer.from(canonicalGrant(payload)), key, Buffer.from(signature, "base64"));
  } catch {
    return false;
  }
}

export function grantDigest(payload: GrantPayload): string {
  return createHash("sha256").update(canonicalGrant(payload)).digest("hex");
}

export function controlPublicKey(): string {
  return loadPlaneKey().publicKey;
}
