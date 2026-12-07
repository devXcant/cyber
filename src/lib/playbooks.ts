import type { Playbook, Signal } from "./types";

export const PLAYBOOKS: Playbook[] = [
  {
    id: "pb-ransomware",
    name: "Ransomware containment",
    family: "extortion",
    summary:
      "Authorized isolation, evidence hold, and restore path. No payment negotiation as a default.",
    triggers: ["ransomware", "lockbit", "akira", "ransomhub", "encrypt"],
    steps: [
      {
        title: "Freeze the blast radius",
        detail:
          "With written client authorization, isolate affected segments and identity providers. Snapshot, do not wipe. Preserve volatile evidence first.",
      },
      {
        title: "Identity and backup truth",
        detail:
          "Confirm which identity plane and backup set still verify clean. Disable standing admin, rotate only after the foothold is known.",
      },
      {
        title: "Name the family from public hints",
        detail:
          "Map note text, extension, and leak-site claims to a known family. Use that only to choose restore and reporting paths, not to touch adversary infrastructure.",
      },
      {
        title: "Lawful comms and regulator clock",
        detail:
          "Stand up a single client-owned channel. Start legal, insurer, and regulator timers. Cinder fee is quoted against the ransom ask, not instead of counsel.",
      },
      {
        title: "Restore and watch the re-entry",
        detail:
          "Rebuild from known-good media. Hunt for the original access path (VPN, email, exposed admin) and close that path before users return.",
      },
    ],
  },
  {
    id: "pb-kev",
    name: "KEV emergency patch",
    family: "vulnerability",
    summary:
      "CISA-known exploited CVE. Patch or mitigate the watched surface before opportunistic scanning lands.",
    triggers: ["cisa-kev", "exploit-in-wild", "actively exploited"],
    steps: [
      {
        title: "Confirm the watched asset",
        detail:
          "Match vendor/product/CPE hints to the client inventory you were authorized to see. If it is not in scope, do not scan it.",
      },
      {
        title: "Apply vendor mitigation",
        detail:
          "Use the vendor advisory and CISA required action. Prefer official patches and published workarounds over custom bypasses.",
      },
      {
        title: "Evidence the change",
        detail:
          "Record version before/after, change ticket, and who authorized the window. This is the billable artifact.",
      },
      {
        title: "Watch for follow-on",
        detail:
          "Keep the CVE on the watch list for 14 days. New public exploit writeups raise confidence, they do not authorize extra access.",
      },
    ],
  },
  {
    id: "pb-webapp",
    name: "Web / SaaS compromise",
    family: "application",
    summary:
      "Public-facing app or IdP suspected compromised. Contain sessions and rebuild trust.",
    triggers: ["wordpress", "exchange", "okta", "saas", "web", "api"],
    steps: [
      {
        title: "Session and token burn",
        detail:
          "On authorized tenants only: revoke sessions, rotate IdP secrets, lock stale OAuth grants. Do not replay stolen tokens.",
      },
      {
        title: "Edge and origin",
        detail:
          "Review WAF, DNS, and deploy logs the client already collects. Look for new admin users, webhooks, and outbound destinations.",
      },
      {
        title: "Ship a clean build",
        detail:
          "Redeploy from signed CI. Diff config and secrets. The fix is a known-good release, not a hotfix on a dirty host.",
      },
    ],
  },
  {
    id: "pb-credential",
    name: "Credential and mailbox",
    family: "identity",
    summary:
      "Leaked or replayed credentials. Reset, contain mail rules, and close the phish path.",
    triggers: ["credential", "phishing", "mailbox", "okta", "entra", "mfa"],
    steps: [
      {
        title: "Lock the identity",
        detail:
          "Disable the suspected principals. Force MFA re-enrollment after the client confirms the human. Pull sign-in logs they already retain.",
      },
      {
        title: "Mailbox and SaaS rules",
        detail:
          "Hunt inbox rules, app passwords, and consent grants. Remove only with ticketed approval.",
      },
      {
        title: "Close the entry story",
        detail:
          "If the hint is a public phish kit or infostealer listing, treat it as a reset event, not an invitation to buy logs.",
      },
    ],
  },
  {
    id: "pb-supply",
    name: "Supply-chain / vendor",
    family: "third-party",
    summary:
      "A vendor, OS, or library the client depends on is in the signal. Reduce trust, do not attack the vendor.",
    triggers: ["supply", "vendor", "library", "update", "os-release"],
    steps: [
      {
        title: "Map the dependency",
        detail:
          "List which watched apps and servers consume the named product. Client CMDB or a verbal inventory is enough to start.",
      },
      {
        title: "Stage the official update",
        detail:
          "Take the vendor's signed release. Pin versions. Do not sideload unofficial patches.",
      },
      {
        title: "Contract and notice",
        detail:
          "If the vendor is the incident owner, Cinder drafts the client notice and watches their status page. We do not impersonate the vendor.",
      },
    ],
  },
  {
    id: "pb-exfil",
    name: "Data exposure",
    family: "privacy",
    summary:
      "Leak-site, misconfig, or stolen dataset claim. Scope, notify, and shut the share.",
    triggers: ["breach", "leak", "exfil", "stolen data", "exposure"],
    steps: [
      {
        title: "Scope what left",
        detail:
          "Use the client's own logs and the public listing metadata. Do not download leak dumps onto Cinder machines.",
      },
      {
        title: "Shut the share",
        detail:
          "Close the bucket, repo, or partner feed that matches the hint. Rotate keys that sat next to that data.",
      },
      {
        title: "Notice clock",
        detail:
          "Legal owns notification. Cinder produces the timeline and the affected-system list they already authorized us to see.",
      },
    ],
  },
];

export function pickPlaybook(signal: Signal | null): Playbook {
  if (!signal) return PLAYBOOKS[5];
  const blob = `${signal.kind} ${signal.source} ${signal.title} ${signal.summary} ${signal.hints
    .map((h) => h.value)
    .join(" ")}`.toLowerCase();

  let best: Playbook = PLAYBOOKS[5];
  let score = 0;
  for (const pb of PLAYBOOKS) {
    const hits = pb.triggers.filter((t) => blob.includes(t.toLowerCase())).length;
    const bonus =
      (signal.ransomwareUse && pb.id === "pb-ransomware" ? 3 : 0) +
      (signal.source === "cisa-kev" && pb.id === "pb-kev" ? 3 : 0);
    const n = hits + bonus;
    if (n > score) {
      score = n;
      best = pb;
    }
  }
  return best;
}

export function quoteFee(input: {
  signal: Signal | null;
  ransomAskUsd: number | null;
}): number {
  let fee = 42000;
  if (!input.signal) return fee;
  if (input.signal.severity === "critical") fee += 18000;
  if (input.signal.ransomwareUse || input.signal.kind === "ransomware") fee += 24000;
  if (input.signal.matchedWatchIds.length) fee += 9000;
  if (input.ransomAskUsd && input.ransomAskUsd > 0) {
    const against = Math.round(input.ransomAskUsd * 0.12);
    fee = Math.max(fee, Math.min(against, 250000));
  }
  return fee;
}
