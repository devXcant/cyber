import { makeId } from "./id";
import type { WatchItem, WatchKind } from "./types";

type Seed = {
  kind: WatchKind;
  name: string;
  aliases: string[];
  notes: string;
};

const SEEDS: Seed[] = [
  {
    kind: "os",
    name: "Microsoft Windows",
    aliases: ["windows", "windows server", "active directory", "exchange"],
    notes: "Desktop + server + identity plane.",
  },
  {
    kind: "os",
    name: "Apple Darwin",
    aliases: ["macos", "mac os", "ios", "ipados", "safari", "apple"],
    notes: "macOS / iOS release and advisory watch.",
  },
  {
    kind: "os",
    name: "Ubuntu / Debian",
    aliases: ["ubuntu", "debian", "linux kernel"],
    notes: "Common cloud guest images.",
  },
  {
    kind: "os",
    name: "Android",
    aliases: ["android", "pixel"],
    notes: "AOSP and Pixel bulletins.",
  },
  {
    kind: "product",
    name: "Cisco / ASA / FTD",
    aliases: ["cisco", "asa", "ftd", "ios xe"],
    notes: "Edge gear that shows up in KEV constantly.",
  },
  {
    kind: "product",
    name: "Fortinet",
    aliases: ["fortinet", "fortigate", "fortimanager", "fortios"],
    notes: "VPN / firewall KEV regular.",
  },
  {
    kind: "product",
    name: "Palo Alto Networks",
    aliases: ["palo alto", "pan-os", "globalprotect"],
    notes: "PAN-OS and GlobalProtect.",
  },
  {
    kind: "product",
    name: "Ivanti / Pulse",
    aliases: ["ivanti", "pulse secure", "connect secure"],
    notes: "Edge appliance cluster.",
  },
  {
    kind: "company",
    name: "Microsoft",
    aliases: ["microsoft", "azure", "m365", "entra", "sharepoint"],
    notes: "High-profile cloud + identity.",
  },
  {
    kind: "company",
    name: "Google",
    aliases: ["google", "gcp", "chrome", "workspace"],
    notes: "Chrome and Workspace blast radius.",
  },
  {
    kind: "company",
    name: "Amazon",
    aliases: ["amazon", "aws", "amazon web services"],
    notes: "Cloud control plane watch.",
  },
  {
    kind: "company",
    name: "Cloudflare",
    aliases: ["cloudflare"],
    notes: "Edge / DNS dependency.",
  },
  {
    kind: "company",
    name: "Okta",
    aliases: ["okta"],
    notes: "IdP concentration risk.",
  },
  {
    kind: "company",
    name: "CrowdStrike",
    aliases: ["crowdstrike", "falcon"],
    notes: "EDR outage and supply-chain class events.",
  },
  {
    kind: "app",
    name: "WordPress",
    aliases: ["wordpress", "woocommerce"],
    notes: "Most common deployed CMS.",
  },
  {
    kind: "app",
    name: "Kubernetes",
    aliases: ["kubernetes", "k8s", "ingress-nginx"],
    notes: "Cluster control plane.",
  },
];

export function seedWatch(): WatchItem[] {
  const now = new Date().toISOString();
  return SEEDS.map((s) => ({
    id: makeId("WAT"),
    kind: s.kind,
    name: s.name,
    aliases: s.aliases,
    notes: s.notes,
    createdAt: now,
    lastMatchAt: null,
    matchCount: 0,
    status: "active",
  }));
}
