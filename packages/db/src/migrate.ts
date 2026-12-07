import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db, closeDb } from "./client";

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "migrations");

export async function migrate(): Promise<string[]> {
  const sql = db();
  await sql`CREATE TABLE IF NOT EXISTS schema_migrations (
    id text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`;
  const applied = await sql<{ id: string }[]>`SELECT id FROM schema_migrations`;
  const have = new Set(applied.map((r) => r.id));
  const files = fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  const ran: string[] = [];
  for (const file of files) {
    if (have.has(file)) continue;
    const text = fs.readFileSync(path.join(DIR, file), "utf8");
    await sql.begin(async (tx) => {
      await tx.unsafe(text);
      await tx`INSERT INTO schema_migrations (id) VALUES (${file})`;
    });
    ran.push(file);
  }
  return ran;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  migrate()
    .then(async (ran) => {
      process.stdout.write(ran.length ? `migrated ${ran.join(", ")}\n` : "migrations up to date\n");
      await closeDb();
    })
    .catch(async (err) => {
      process.stderr.write(`${err instanceof Error ? err.message : err}\n`);
      await closeDb();
      process.exitCode = 1;
    });
}
