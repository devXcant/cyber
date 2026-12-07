export type Severity = "critical" | "high" | "medium" | "low" | "info";

export type SignalKind =
  | "breach"
  | "exploit-in-wild"
  | "cve"
  | "advisory"
  | "os-release"
  | "ransomware"
  | "news";

export type SourceId =
  | "cisa-kev"
  | "nvd"
  | "cisa-alerts"
  | "bleeping"
  | "krebs"
  | "thn"
  | "ubuntu"
  | "msrc"
  | "apple";

export type HintKind =
  | "cve"
  | "product"
  | "vendor"
  | "malware"
  | "sector"
  | "os"
  | "company";

export type Hint = {
  kind: HintKind;
  value: string;
};

export type Signal = {
  id: string;
  source: SourceId;
  kind: SignalKind;
  title: string;
  summary: string;
  url: string;
  publishedAt: string;
  ingestedAt: string;
  severity: Severity;
  confidence: number;
  hints: Hint[];
  cves: string[];
  vendor: string;
  product: string;
  ransomwareUse: boolean;
  matchedWatchIds: string[];
  rawKey: string;
};

export type WatchKind = "company" | "os" | "app" | "server" | "product";

export type WatchStatus = "active" | "paused";

export type WatchItem = {
  id: string;
  kind: WatchKind;
  name: string;
  aliases: string[];
  notes: string;
  createdAt: string;
  lastMatchAt: string | null;
  matchCount: number;
  status: WatchStatus;
};

export type AuthState = "pending" | "signed" | "active" | "closed";

export type EngageStatus =
  | "draft"
  | "active"
  | "contained"
  | "restored"
  | "billed";

export type StepStatus = "pending" | "running" | "done" | "blocked";

export type EngagementStep = {
  id: string;
  title: string;
  detail: string;
  status: StepStatus;
};

export type Engagement = {
  id: string;
  client: string;
  sector: string;
  authorization: AuthState;
  status: EngageStatus;
  signalIds: string[];
  playbookId: string;
  steps: EngagementStep[];
  notes: string;
  ransomAskUsd: number | null;
  cinderFeeUsd: number;
  createdAt: string;
  updatedAt: string;
};

export type Playbook = {
  id: string;
  name: string;
  family: string;
  summary: string;
  triggers: string[];
  steps: { title: string; detail: string }[];
};

export type SourceStat = {
  fetched: number;
  created: number;
  error?: string;
};

export type IngestRun = {
  id: string;
  startedAt: string;
  finishedAt: string | null;
  status: "scanning" | "running" | "compiling" | "done" | "failed";
  sourceStats: Record<string, SourceStat>;
};

export type Pulse = {
  now: string;
  lastRun: IngestRun | null;
  totals: {
    signals: number;
    last24h: number;
    kev: number;
    watchHits: number;
    openEngagements: number;
  };
  ingest: {
    scanning: boolean;
    running: boolean;
    compiling: boolean;
  };
};

export type StoreShape = {
  signals: Signal[];
  watch: WatchItem[];
  engagements: Engagement[];
  runs: IngestRun[];
};
