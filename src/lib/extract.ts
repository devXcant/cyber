import type { Hint, Severity, SignalKind } from "./types";

const CVE_RE = /CVE-\d{4}-\d{4,7}/gi;

const MALWARE = [
  "lockbit",
  "alphv",
  "blackcat",
  "clop",
  "cl0p",
  "akira",
  "play",
  "ransomhub",
  "bianlian",
  "8base",
  "medusa",
  "fog",
  "qilin",
  "royal",
  "black basta",
  "conti",
  "revil",
  "ragnar",
  "hive",
  "vice society",
  "inc ransom",
  "dragonforce",
  "safepay",
  "lynx",
  "termite",
  "anubis",
  "luna",
  "kairos",
];

const OS_HINTS = [
  "windows",
  "windows server",
  "macos",
  "mac os",
  "ios",
  "ipados",
  "android",
  "ubuntu",
  "debian",
  "rhel",
  "red hat",
  "centos",
  "linux kernel",
  "chromeos",
];

const SECTORS = [
  "healthcare",
  "hospital",
  "finance",
  "bank",
  "insurance",
  "energy",
  "utility",
  "telecom",
  "government",
  "federal",
  "education",
  "university",
  "retail",
  "manufacturing",
  "aviation",
  "defense",
  "saas",
];

const BREACH_WORDS = [
  "breach",
  "ransomware",
  "data leak",
  "exfiltrat",
  "stolen data",
  "compromised",
  "hacked",
  "intrusion",
  "incident",
];

const RANSOM_WORDS = ["ransomware", "ransom", "encrypt", "double extortion"];

export function uniqueCves(text: string): string[] {
  const found = text.match(CVE_RE) ?? [];
  return [...new Set(found.map((c) => c.toUpperCase()))];
}

function hasAny(text: string, words: string[]): boolean {
  return words.some((w) => text.includes(w));
}

export function extractHints(input: {
  title: string;
  summary: string;
  vendor?: string;
  product?: string;
}): Hint[] {
  const blob = `${input.title} ${input.summary}`.toLowerCase();
  const hints: Hint[] = [];
  const seen = new Set<string>();

  const push = (kind: Hint["kind"], value: string) => {
    const key = `${kind}:${value.toLowerCase()}`;
    if (seen.has(key) || !value.trim()) return;
    seen.add(key);
    hints.push({ kind, value });
  };

  for (const cve of uniqueCves(`${input.title} ${input.summary}`)) {
    push("cve", cve);
  }
  if (input.vendor) push("vendor", input.vendor);
  if (input.product) push("product", input.product);

  for (const name of MALWARE) {
    if (blob.includes(name)) push("malware", name);
  }
  for (const os of OS_HINTS) {
    if (blob.includes(os)) push("os", os);
  }
  for (const sector of SECTORS) {
    if (blob.includes(sector)) push("sector", sector);
  }

  return hints;
}

export function inferKind(input: {
  title: string;
  summary: string;
  sourceKind?: SignalKind;
  ransomwareUse?: boolean;
}): SignalKind {
  if (input.sourceKind) return input.sourceKind;
  const blob = `${input.title} ${input.summary}`.toLowerCase();
  if (input.ransomwareUse || hasAny(blob, RANSOM_WORDS)) return "ransomware";
  if (hasAny(blob, BREACH_WORDS)) return "breach";
  if (blob.includes("exploit") || blob.includes("actively exploited")) {
    return "exploit-in-wild";
  }
  if (uniqueCves(blob).length) return "cve";
  return "news";
}

export function inferSeverity(input: {
  title: string;
  summary: string;
  kind: SignalKind;
  ransomwareUse?: boolean;
  cvss?: number;
}): Severity {
  if (typeof input.cvss === "number") {
    if (input.cvss >= 9) return "critical";
    if (input.cvss >= 7) return "high";
    if (input.cvss >= 4) return "medium";
    return "low";
  }
  const blob = `${input.title} ${input.summary}`.toLowerCase();
  if (
    input.ransomwareUse ||
    input.kind === "ransomware" ||
    blob.includes("critical") ||
    blob.includes("zero-day") ||
    blob.includes("0-day") ||
    blob.includes("actively exploited")
  ) {
    return "critical";
  }
  if (
    input.kind === "exploit-in-wild" ||
    blob.includes("high") ||
    blob.includes("breach")
  ) {
    return "high";
  }
  if (input.kind === "os-release" || input.kind === "advisory") return "medium";
  return "info";
}

export function inferConfidence(input: {
  source: string;
  hasCve: boolean;
  ransomwareUse?: boolean;
}): number {
  let n = 0.55;
  if (input.source === "cisa-kev") n = 0.96;
  if (input.source === "nvd") n = 0.88;
  if (input.source === "cisa-alerts") n = 0.9;
  if (input.source === "ubuntu" || input.source === "msrc" || input.source === "apple") {
    n = 0.86;
  }
  if (input.hasCve) n = Math.min(0.99, n + 0.04);
  if (input.ransomwareUse) n = Math.min(0.99, n + 0.03);
  return Number(n.toFixed(2));
}

export function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type RssItem = {
  title: string;
  link: string;
  date: string;
  summary: string;
};

function grab(block: string, names: string[]): string {
  for (const name of names) {
    const tagged = block.match(
      new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"),
    );
    if (tagged?.[1]) return decodeXml(tagged[1]);
    const href = block.match(
      new RegExp(`<${name}[^>]+href=["']([^"']+)["']`, "i"),
    );
    if (href?.[1]) return href[1].trim();
  }
  return "";
}

export function parseFeed(xml: string): RssItem[] {
  const bodies = xml
    .split(/<(?:item|entry)(?:\s[^>]*)?>/i)
    .slice(1)
    .map((part) => part.split(/<\/(?:item|entry)>/i)[0] ?? "");

  return bodies
    .map((block) => {
      const title = grab(block, ["title"]);
      const link = grab(block, ["link", "id", "guid"]);
      const date = grab(block, ["pubDate", "published", "updated", "dc:date"]);
      const summary = grab(block, [
        "description",
        "summary",
        "content",
        "content:encoded",
      ]);
      return { title, link, date, summary };
    })
    .filter((item) => item.title.length > 0);
}

export function toIso(value: string, fallback = new Date()): string {
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return fallback.toISOString();
  return new Date(parsed).toISOString();
}
