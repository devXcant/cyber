import { db, displayId } from "@cinder/db";
import { clusterKey } from "./correlate";
import type { Signal } from "./types";

export async function recordSourceHealth(input: {
  source: string;
  fetched: number;
  created: number;
  error?: string;
}): Promise<void> {
  const sql = db();
  if (input.error) {
    await sql`
      INSERT INTO intel_source_health (
        source, last_error_at, last_error, consecutive_failures, backoff_until, fetched, created
      ) VALUES (
        ${input.source}, now(), ${input.error}, 1,
        now() + (interval '1 minute' * 2), ${input.fetched}, ${input.created}
      )
      ON CONFLICT (source) DO UPDATE SET
        last_error_at = now(),
        last_error = excluded.last_error,
        consecutive_failures = intel_source_health.consecutive_failures + 1,
        backoff_until = now() + (interval '1 minute' * LEAST(intel_source_health.consecutive_failures + 1, 30)),
        fetched = excluded.fetched,
        created = excluded.created
    `;
    return;
  }
  await sql`
    INSERT INTO intel_source_health (
      source, last_ok_at, last_error, consecutive_failures, backoff_until, fetched, created
    ) VALUES (
      ${input.source}, now(), null, 0, null, ${input.fetched}, ${input.created}
    )
    ON CONFLICT (source) DO UPDATE SET
      last_ok_at = now(),
      last_error = null,
      consecutive_failures = 0,
      backoff_until = null,
      fetched = excluded.fetched,
      created = excluded.created
  `;
}

export async function sourceBlocked(source: string): Promise<boolean> {
  const sql = db();
  const rows = await sql<{ backoff_until: Date | null }[]>`
    SELECT backoff_until FROM intel_source_health WHERE source = ${source}
  `;
  const until = rows[0]?.backoff_until;
  return Boolean(until && until.getTime() > Date.now());
}

export async function persistSignals(orgId: string | null, incoming: Signal[]): Promise<void> {
  const sql = db();
  for (const s of incoming) {
    const publishedDate = s.publishedAt ? new Date(s.publishedAt) : null;
    const published = publishedDate && !Number.isNaN(publishedDate.getTime()) ? publishedDate : null;
    const ingestedDate = s.ingestedAt ? new Date(s.ingestedAt) : new Date();
    const ingested = Number.isNaN(ingestedDate.getTime()) ? new Date() : ingestedDate;
    const rows = await sql<{ id: string }[]>`
      INSERT INTO signals (
        display_id, organization_id, source, kind, title, summary, url,
        published_at, ingested_at, severity, confidence, hints, cves,
        vendor, product, ransomware_use, raw_key
      ) VALUES (
        ${displayId("SIG")}, ${orgId}, ${s.source}, ${s.kind}, ${s.title}, ${s.summary}, ${s.url},
        ${published}, ${ingested}, ${s.severity}, ${s.confidence},
        ${JSON.stringify(s.hints)}::jsonb, ${s.cves}, ${s.vendor}, ${s.product},
        ${s.ransomwareUse}, ${s.rawKey}
      )
      ON CONFLICT (raw_key) DO UPDATE SET
        title = excluded.title,
        summary = excluded.summary,
        severity = excluded.severity
      RETURNING id
    `;
    const signalId = rows[0]?.id;
    if (!signalId) continue;
    const key = clusterKey(s);
    const clusters = await sql<{ id: string }[]>`
      INSERT INTO signal_clusters (
        organization_id, display_id, key, title, severity, signal_count, cves
      ) VALUES (
        ${orgId}, ${displayId("CLU")}, ${key}, ${s.title}, ${s.severity}, 0, ${s.cves}
      )
      ON CONFLICT (organization_id, key) DO UPDATE SET
        updated_at = now(),
        title = excluded.title,
        severity = CASE
          WHEN excluded.severity = 'critical' THEN 'critical'
          ELSE signal_clusters.severity
        END,
        cves = (SELECT ARRAY(SELECT DISTINCT unnest(signal_clusters.cves || excluded.cves)))
      RETURNING id
    `;
    const clusterId = clusters[0]?.id;
    if (clusterId) {
      await sql`
        INSERT INTO cluster_signals (cluster_id, signal_id)
        VALUES (${clusterId}, ${signalId})
        ON CONFLICT DO NOTHING
      `;
      await sql`
        UPDATE signal_clusters SET signal_count = (
          SELECT count(*) FROM cluster_signals WHERE cluster_id = ${clusterId}
        )
        WHERE id = ${clusterId}
      `;
    }
    for (const cve of s.cves) {
      await sql`
        INSERT INTO vulnerabilities (
          organization_id, cve, title, severity, source, url, published_at,
          ransomware_use, signal_id
        ) VALUES (
          ${orgId}, ${cve}, ${s.title}, ${s.severity}, ${s.source}, ${s.url},
          ${s.publishedAt}, ${s.ransomwareUse}, ${signalId}
        )
        ON CONFLICT (cve, source) DO UPDATE SET
          title = excluded.title,
          severity = excluded.severity
      `;
    }
  }
}

export async function defaultOrgId(): Promise<string | null> {
  const sql = db();
  const rows = await sql<{ id: string }[]>`
    SELECT id FROM organizations ORDER BY created_at ASC LIMIT 1
  `;
  return rows[0]?.id ?? null;
}
