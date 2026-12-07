import { runInvestigation } from "../src/lib/server/investigate";
import { db, closeDb } from "@cinder/db";

async function main() {
  const sql = db();
  const rows = await sql<{ id: string; organization_id: string; display_id: string }[]>`
    SELECT id, organization_id, display_id FROM incidents ORDER BY created_at DESC LIMIT 1
  `;
  const incident = rows[0];
  if (!incident) throw new Error("no incident");
  const result = await runInvestigation({
    organizationId: incident.organization_id,
    incidentId: incident.id,
  });
  process.stdout.write(
    `${incident.display_id} ${result.status} ${result.plan?.model ?? ""} ${result.plan?.requestedCommands.join(",") ?? result.error ?? ""}\n`,
  );
  await closeDb();
}

main().catch(async (err) => {
  process.stderr.write(`${err instanceof Error ? err.message : err}\n`);
  await closeDb();
  process.exitCode = 1;
});
