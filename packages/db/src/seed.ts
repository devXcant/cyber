import { db } from "./client";

const PLAYBOOKS = [
  {
    id: "pb-ransomware",
    name: "Ransomware containment",
    family: "extortion",
    summary: "Authorized isolation, evidence hold, and restore path.",
    triggers: ["ransomware", "lockbit", "akira", "ransomhub", "encrypt"],
    steps: [
      { title: "Freeze the blast radius", detail: "Isolate authorized segments. Snapshot, do not wipe." },
      { title: "Identity and backup truth", detail: "Confirm which identity plane and backup set still verify clean." },
    ],
  },
  {
    id: "pb-kev",
    name: "KEV emergency patch",
    family: "vulnerability",
    summary: "CISA-known exploited CVE. Patch or mitigate the watched surface.",
    triggers: ["cisa-kev", "exploit-in-wild", "actively exploited"],
    steps: [
      { title: "Confirm the watched asset", detail: "Match vendor/product to authorized inventory." },
      { title: "Apply vendor mitigation", detail: "Official patches and published workarounds only." },
    ],
  },
  {
    id: "pb-webapp",
    name: "Web / SaaS compromise",
    family: "application",
    summary: "Public-facing app or IdP suspected compromised.",
    triggers: ["wordpress", "exchange", "okta", "saas", "web", "api"],
    steps: [{ title: "Session and token burn", detail: "On authorized tenants only: revoke sessions." }],
  },
  {
    id: "pb-credential",
    name: "Credential and mailbox",
    family: "identity",
    summary: "Leaked or replayed credentials.",
    triggers: ["credential", "phishing", "mailbox", "okta", "entra", "mfa"],
    steps: [{ title: "Lock the identity", detail: "Disable suspected principals after human confirm." }],
  },
  {
    id: "pb-supply",
    name: "Supply-chain / vendor",
    family: "third-party",
    summary: "A vendor or library the client depends on is in the signal.",
    triggers: ["supply", "vendor", "library", "update", "os-release"],
    steps: [{ title: "Map the dependency", detail: "List watched apps that consume the named product." }],
  },
  {
    id: "pb-exfil",
    name: "Data exposure",
    family: "privacy",
    summary: "Leak-site, misconfig, or stolen dataset claim.",
    triggers: ["breach", "leak", "exfil", "stolen data", "exposure"],
    steps: [{ title: "Scope what left", detail: "Use the client's own logs. Do not download leak dumps." }],
  },
];

export async function seedPlaybooks(): Promise<void> {
  const sql = db();
  for (const pb of PLAYBOOKS) {
    await sql`
      INSERT INTO playbooks (id, name, family, summary, triggers, steps)
      VALUES (
        ${pb.id}, ${pb.name}, ${pb.family}, ${pb.summary},
        ${pb.triggers}, ${sql.json(pb.steps)}
      )
      ON CONFLICT (id) DO UPDATE SET
        name = excluded.name,
        family = excluded.family,
        summary = excluded.summary,
        triggers = excluded.triggers,
        steps = excluded.steps
    `;
  }
}
