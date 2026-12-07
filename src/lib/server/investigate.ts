import { geminiConfigured, planInvestigation, type InvestigationPlan } from "@cinder/ai";
import { db } from "@cinder/db";
import { evaluate } from "@cinder/policy";
import { SCOPE_FOR_COMMAND } from "@cinder/protocol";
import type { Scope } from "@cinder/types";

export async function runInvestigation(input: {
  organizationId: string;
  incidentId: string;
}): Promise<{
  runId: string;
  status: string;
  plan: InvestigationPlan | null;
  policy: { command: string; scope: string; allow: boolean; reason: string }[];
  error?: string;
}> {
  const sql = db();
  const incidents = await sql<{
    id: string;
    display_id: string;
    title: string;
    severity: string;
    status: string;
    source: string;
    case_id: string;
  }[]>`
    SELECT id, display_id, title, severity, status, source, case_id
    FROM incidents
    WHERE organization_id = ${input.organizationId}
      AND (id::text = ${input.incidentId} OR display_id = ${input.incidentId})
    LIMIT 1
  `;
  const incident = incidents[0];
  if (!incident) throw new Error("incident not found");
  const cases = await sql<{ title: string }[]>`
    SELECT title FROM cases WHERE id = ${incident.case_id}
  `;
  const assets = await sql<{ name: string }[]>`
    SELECT name FROM assets WHERE organization_id = ${input.organizationId} AND status = ${"active"}
    ORDER BY last_match_at DESC NULLS LAST
    LIMIT 20
  `;
  const vulns = await sql<{ cve: string; title: string; severity: string }[]>`
    SELECT cve, title, severity FROM vulnerabilities
    WHERE organization_id = ${input.organizationId} OR organization_id IS NULL
    ORDER BY published_at DESC NULLS LAST
    LIMIT 8
  `;
  const findings = await sql<{ title: string; kind: string; detail: string }[]>`
    SELECT title, kind, detail FROM findings
    WHERE organization_id = ${input.organizationId} AND incident_id = ${incident.id}
    ORDER BY created_at DESC
    LIMIT 8
  `;
  const signals = await sql<{ title: string; source: string; cves: string[] }[]>`
    SELECT s.title, s.source, s.cves
    FROM signals s
    JOIN case_signals cs ON cs.signal_id = s.id
    WHERE cs.case_id = ${incident.case_id}
    LIMIT 20
  `;
  const created = await sql<{ id: string }[]>`
    INSERT INTO ai_runs (organization_id, incident_id, kind, status, output)
    VALUES (
      ${input.organizationId}, ${incident.id}, ${"investigation"}, ${"running"},
      ${JSON.stringify({ version: "pending" })}::jsonb
    )
    RETURNING id
  `;
  const runId = created[0]?.id;
  if (!runId) throw new Error("ai_run create failed");
  if (!geminiConfigured()) {
    await sql`
      UPDATE ai_runs SET status = ${"failed"}, output = ${JSON.stringify({ error: "GEMINI_API_KEY missing" })}::jsonb
      WHERE id = ${runId}
    `;
    return { runId, status: "failed", plan: null, policy: [], error: "GEMINI_API_KEY missing" };
  }
  try {
    const plan = await planInvestigation({
      incident: {
        displayId: incident.display_id,
        title: incident.title,
        severity: incident.severity,
        status: incident.status,
        source: incident.source,
      },
      caseTitle: cases[0]?.title ?? "",
      assets: assets.map((a) => a.name),
      vulns,
      findings,
      signals,
    });
    const policy = plan.requestedCommands.map((command) => {
      const scope = SCOPE_FOR_COMMAND[command];
      const decision = evaluate({
        organizationId: input.organizationId,
        incidentId: incident.id,
        requestedScope: scope as Scope,
      });
      return { command, scope, allow: decision.allow, reason: decision.reason };
    });
    for (const finding of plan.findings) {
      await sql`
        INSERT INTO findings (organization_id, incident_id, kind, title, detail)
        VALUES (${input.organizationId}, ${incident.id}, ${finding.kind}, ${finding.title}, ${finding.detail})
      `;
    }
    await sql`
      UPDATE ai_runs SET
        status = ${"completed"},
        output = ${JSON.stringify({ plan, policy })}::jsonb
      WHERE id = ${runId}
    `;
    return { runId, status: "completed", plan, policy };
  } catch (err) {
    const message = err instanceof Error ? err.message : "investigate failed";
    await sql`
      UPDATE ai_runs SET status = ${"failed"}, output = ${JSON.stringify({ error: message })}::jsonb
      WHERE id = ${runId}
    `;
    return { runId, status: "failed", plan: null, policy: [], error: message };
  }
}
