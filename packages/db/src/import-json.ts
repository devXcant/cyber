import fs from "node:fs";
import path from "node:path";
import { db } from "./client";
import { displayId } from "./ids";

type JsonWatch = {
  id: string;
  kind: string;
  name: string;
  aliases: string[];
  notes: string;
  status: string;
  lastMatchAt: string | null;
  matchCount: number;
};

type JsonSignal = {
  id: string;
  source: string;
  kind: string;
  title: string;
  summary: string;
  url: string;
  publishedAt: string;
  ingestedAt: string;
  severity: string;
  confidence: number;
  hints: unknown;
  cves: string[];
  vendor: string;
  product: string;
  ransomwareUse: boolean;
  matchedWatchIds: string[];
  rawKey: string;
};

type JsonEngagement = {
  id: string;
  client: string;
  sector: string;
  status: string;
  signalIds: string[];
  playbookId: string;
  steps: { title: string; detail: string; status: string }[];
  notes: string;
  ransomAskUsd: number | null;
  cinderFeeUsd: number;
};

type Store = {
  signals?: JsonSignal[];
  watch?: JsonWatch[];
  engagements?: JsonEngagement[];
  runs?: {
    id: string;
    startedAt: string;
    finishedAt: string | null;
    status: string;
    sourceStats: unknown;
  }[];
};

export async function importJson(orgId: string, file = path.join(process.cwd(), "data", "cinder.json")): Promise<{
  assets: number;
  signals: number;
  cases: number;
}> {
  if (!fs.existsSync(file)) {
    return { assets: 0, signals: 0, cases: 0 };
  }
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as Store;
  const sql = db();
  const watchMap = new Map<string, string>();
  let assets = 0;
  for (const w of raw.watch ?? []) {
    const rows = await sql<{ id: string }[]>`
      INSERT INTO assets (
        organization_id, display_id, kind, name, aliases, notes, status,
        last_match_at, match_count
      ) VALUES (
        ${orgId}, ${w.id}, ${w.kind}, ${w.name}, ${w.aliases}, ${w.notes},
        ${w.status}, ${w.lastMatchAt}, ${w.matchCount}
      )
      ON CONFLICT (display_id) DO UPDATE SET
        name = excluded.name,
        aliases = excluded.aliases,
        match_count = excluded.match_count
      RETURNING id
    `;
    if (rows[0]) {
      watchMap.set(w.id, rows[0].id);
      assets += 1;
    }
  }

  const signalMap = new Map<string, string>();
  let signals = 0;
  for (const s of raw.signals ?? []) {
    const rows = await sql<{ id: string }[]>`
      INSERT INTO signals (
        display_id, organization_id, source, kind, title, summary, url,
        published_at, ingested_at, severity, confidence, hints, cves,
        vendor, product, ransomware_use, raw_key
      ) VALUES (
        ${s.id}, ${orgId}, ${s.source}, ${s.kind}, ${s.title}, ${s.summary}, ${s.url},
        ${s.publishedAt}, ${s.ingestedAt}, ${s.severity}, ${s.confidence},
        ${JSON.stringify(s.hints)}::jsonb, ${s.cves}, ${s.vendor}, ${s.product},
        ${s.ransomwareUse}, ${s.rawKey}
      )
      ON CONFLICT (raw_key) DO UPDATE SET title = excluded.title
      RETURNING id
    `;
    if (rows[0]) {
      signalMap.set(s.id, rows[0].id);
      signals += 1;
      for (const wid of s.matchedWatchIds ?? []) {
        const assetId = watchMap.get(wid);
        if (!assetId) continue;
        await sql`
          INSERT INTO signal_asset_matches (signal_id, asset_id, organization_id)
          VALUES (${rows[0].id}, ${assetId}, ${orgId})
          ON CONFLICT DO NOTHING
        `;
      }
    }
  }

  let cases = 0;
  for (const e of raw.engagements ?? []) {
    const existing = await sql<{ id: string }[]>`
      SELECT id FROM cases WHERE display_id = ${e.id}
    `;
    let caseId = existing[0]?.id;
    if (!caseId) {
      const inserted = await sql<{ id: string }[]>`
        INSERT INTO cases (
          organization_id, display_id, title, client_name, sector, status,
          playbook_id, notes, ransom_ask_usd, fee_quote_usd
        ) VALUES (
          ${orgId}, ${e.id}, ${e.client}, ${e.client}, ${e.sector}, ${e.status},
          ${e.playbookId}, ${e.notes}, ${e.ransomAskUsd}, ${e.cinderFeeUsd}
        )
        RETURNING id
      `;
      caseId = inserted[0]?.id;
    }
    if (!caseId) continue;
    cases += 1;
    await sql`
      INSERT INTO incidents (
        organization_id, case_id, display_id, title, severity, status, source
      ) VALUES (
        ${orgId}, ${caseId}, ${displayId("INC")}, ${e.client}, ${"high"},
        ${e.status === "contained" ? "contained" : "open"}, ${"intel"}
      )
      ON CONFLICT (display_id) DO NOTHING
    `;
    for (const [i, step] of (e.steps ?? []).entries()) {
      await sql`
        INSERT INTO case_steps (case_id, position, title, detail, status)
        VALUES (${caseId}, ${i + 1}, ${step.title}, ${step.detail}, ${step.status})
      `;
    }
    for (const sid of e.signalIds ?? []) {
      const signalId = signalMap.get(sid);
      if (!signalId) continue;
      await sql`
        INSERT INTO case_signals (case_id, signal_id)
        VALUES (${caseId}, ${signalId})
        ON CONFLICT DO NOTHING
      `;
    }
  }

  for (const run of raw.runs ?? []) {
    await sql`
      INSERT INTO ingest_runs (display_id, status, source_stats, started_at, finished_at)
      VALUES (
        ${run.id}, ${run.status}, ${JSON.stringify(run.sourceStats)}::jsonb,
        ${run.startedAt}, ${run.finishedAt}
      )
      ON CONFLICT (display_id) DO NOTHING
    `;
  }

  return { assets, signals, cases };
}
