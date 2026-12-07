import postgres from "postgres";
import { env } from "@cinder/config";

let sql: postgres.Sql | null = null;

export function db(): postgres.Sql {
  if (!sql) {
    sql = postgres(env().databaseUrl, { max: 8, idle_timeout: 20 });
  }
  return sql;
}

export async function closeDb(): Promise<void> {
  if (!sql) return;
  const current = sql;
  sql = null;
  await current.end();
}
