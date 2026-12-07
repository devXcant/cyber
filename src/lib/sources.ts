import { makeId } from "./id";
import {
  extractHints,
  inferConfidence,
  inferKind,
  inferSeverity,
  parseFeed,
  toIso,
  uniqueCves,
  type RssItem,
} from "./extract";
import type { Signal, SignalKind, SourceId } from "./types";

const UA = "CinderCounterOps/0.1 (+https://cinder.local; authorized-intel-ingest)";

export type SourceDef = {
  id: SourceId;
  label: string;
  kind: SignalKind;
};

export const SOURCE_META: Record<SourceId, SourceDef> = {
  "cisa-kev": { id: "cisa-kev", label: "CISA KEV", kind: "exploit-in-wild" },
  nvd: { id: "nvd", label: "NVD", kind: "cve" },
  "cisa-alerts": { id: "cisa-alerts", label: "CISA Alerts", kind: "advisory" },
  bleeping: { id: "bleeping", label: "BleepingComputer", kind: "news" },
  krebs: { id: "krebs", label: "Krebs", kind: "news" },
  thn: { id: "thn", label: "The Hacker News", kind: "news" },
  ubuntu: { id: "ubuntu", label: "Ubuntu USN", kind: "os-release" },
  msrc: { id: "msrc", label: "Microsoft MSRC", kind: "os-release" },
  apple: { id: "apple", label: "Apple Releases", kind: "os-release" },
};

async function pull(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: { "user-agent": UA, accept: "application/json, application/xml, text/xml, */*" },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`${res.status} ${res.statusText}`);
  }
  return res.text();
}

function signalFrom(input: {
  source: SourceId;
  kind: SignalKind;
  title: string;
  summary: string;
  url: string;
  publishedAt: string;
  vendor?: string;
  product?: string;
  ransomwareUse?: boolean;
  cvss?: number;
  rawKey: string;
}): Signal {
  const cves = uniqueCves(`${input.title} ${input.summary} ${input.url}`);
  const hints = extractHints({
    title: input.title,
    summary: input.summary,
    vendor: input.vendor,
    product: input.product,
  });
  const kind = inferKind({
    title: input.title,
    summary: input.summary,
    sourceKind: input.kind,
    ransomwareUse: input.ransomwareUse,
  });
  const severity = inferSeverity({
    title: input.title,
    summary: input.summary,
    kind,
    ransomwareUse: input.ransomwareUse,
    cvss: input.cvss,
  });
  return {
    id: makeId("SIG"),
    source: input.source,
    kind,
    title: input.title.slice(0, 240),
    summary: input.summary.slice(0, 900),
    url: input.url,
    publishedAt: input.publishedAt,
    ingestedAt: new Date().toISOString(),
    severity,
    confidence: inferConfidence({
      source: input.source,
      hasCve: cves.length > 0,
      ransomwareUse: input.ransomwareUse,
    }),
    hints,
    cves,
    vendor: input.vendor ?? "",
    product: input.product ?? "",
    ransomwareUse: Boolean(input.ransomwareUse),
    matchedWatchIds: [],
    rawKey: input.rawKey,
  };
}

function fromRss(source: SourceId, kind: SignalKind, items: RssItem[], limit: number): Signal[] {
  return items.slice(0, limit).map((item) =>
    signalFrom({
      source,
      kind,
      title: item.title,
      summary: item.summary,
      url: item.link,
      publishedAt: toIso(item.date),
      rawKey: `${source}:${item.link || item.title}`,
    }),
  );
}

type KevItem = {
  cveID: string;
  vendorProject: string;
  product: string;
  vulnerabilityName: string;
  dateAdded: string;
  shortDescription: string;
  requiredAction: string;
  knownRansomwareCampaignUse: string;
  notes: string;
};

export async function fetchCisaKev(): Promise<Signal[]> {
  const raw = await pull(
    "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json",
  );
  const json = JSON.parse(raw) as { vulnerabilities?: KevItem[] };
  const rows = (json.vulnerabilities ?? [])
    .slice()
    .sort((a, b) => (a.dateAdded < b.dateAdded ? 1 : -1))
    .slice(0, 40);
  return rows.map((row) =>
    signalFrom({
      source: "cisa-kev",
      kind: "exploit-in-wild",
      title: `${row.cveID} · ${row.vulnerabilityName}`,
      summary: `${row.shortDescription} Required action: ${row.requiredAction}`.slice(0, 900),
      url: `https://nvd.nist.gov/vuln/detail/${row.cveID}`,
      publishedAt: toIso(row.dateAdded),
      vendor: row.vendorProject,
      product: row.product,
      ransomwareUse: row.knownRansomwareCampaignUse?.toLowerCase() === "known",
      rawKey: `cisa-kev:${row.cveID}`,
    }),
  );
}

type NvdCve = {
  id: string;
  published?: string;
  lastModified?: string;
  descriptions?: { lang: string; value: string }[];
  metrics?: {
    cvssMetricV31?: { cvssData: { baseScore: number } }[];
    cvssMetricV30?: { cvssData: { baseScore: number } }[];
    cvssMetricV2?: { cvssData: { baseScore: number } }[];
  };
};

function nvdScore(cve: NvdCve): number | undefined {
  return (
    cve.metrics?.cvssMetricV31?.[0]?.cvssData.baseScore ??
    cve.metrics?.cvssMetricV30?.[0]?.cvssData.baseScore ??
    cve.metrics?.cvssMetricV2?.[0]?.cvssData.baseScore
  );
}

export async function fetchNvd(): Promise<Signal[]> {
  const end = new Date();
  const start = new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);
  const fmt = (d: Date) => d.toISOString().replace("Z", "");
  const url = `https://services.nvd.nist.gov/rest/json/cves/2.0?resultsPerPage=20&pubStartDate=${fmt(start)}&pubEndDate=${fmt(end)}`;
  const raw = await pull(url);
  const json = JSON.parse(raw) as { vulnerabilities?: { cve: NvdCve }[] };
  return (json.vulnerabilities ?? []).map((wrap) => {
    const cve = wrap.cve;
    const desc =
      cve.descriptions?.find((d) => d.lang === "en")?.value ??
      cve.descriptions?.[0]?.value ??
      "";
    return signalFrom({
      source: "nvd",
      kind: "cve",
      title: cve.id,
      summary: desc,
      url: `https://nvd.nist.gov/vuln/detail/${cve.id}`,
      publishedAt: toIso(cve.published ?? cve.lastModified ?? ""),
      cvss: nvdScore(cve),
      rawKey: `nvd:${cve.id}`,
    });
  });
}

export async function fetchRssSource(
  source: SourceId,
  kind: SignalKind,
  url: string,
  limit = 18,
): Promise<Signal[]> {
  const xml = await pull(url);
  return fromRss(source, kind, parseFeed(xml), limit);
}

export async function runSource(id: SourceId): Promise<Signal[]> {
  switch (id) {
    case "cisa-kev":
      return fetchCisaKev();
    case "nvd":
      return fetchNvd();
    case "cisa-alerts":
      return fetchRssSource(
        id,
        "advisory",
        "https://www.cisa.gov/cybersecurity-advisories/all.xml",
      );
    case "bleeping":
      return fetchRssSource(id, "news", "https://www.bleepingcomputer.com/feed/");
    case "krebs":
      return fetchRssSource(id, "news", "https://krebsonsecurity.com/feed/");
    case "thn":
      return fetchRssSource(id, "news", "https://feeds.feedburner.com/TheHackersNews");
    case "ubuntu":
      return fetchRssSource(
        id,
        "os-release",
        "https://ubuntu.com/security/notices/rss.xml",
      );
    case "msrc":
      return fetchRssSource(
        id,
        "os-release",
        "https://api.msrc.microsoft.com/update-guide/rss",
      );
    case "apple":
      return fetchRssSource(
        id,
        "os-release",
        "https://developer.apple.com/news/releases/rss/releases.rss",
      );
    default:
      return [];
  }
}

export const ALL_SOURCES: SourceId[] = [
  "cisa-kev",
  "nvd",
  "cisa-alerts",
  "bleeping",
  "krebs",
  "thn",
  "ubuntu",
  "msrc",
  "apple",
];
