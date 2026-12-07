import { db } from "@cinder/db";

export async function rateLimit(key: string, limit: number, windowSec: number): Promise<boolean> {
  const sql = db();
  const rows = await sql<{ count: number; reset_at: Date }[]>`
    INSERT INTO rate_limits (key, count, reset_at)
    VALUES (${key}, 1, now() + ${windowSec} * interval '1 second')
    ON CONFLICT (key) DO UPDATE SET
      count = CASE
        WHEN rate_limits.reset_at < now() THEN 1
        ELSE rate_limits.count + 1
      END,
      reset_at = CASE
        WHEN rate_limits.reset_at < now() THEN now() + ${windowSec} * interval '1 second'
        ELSE rate_limits.reset_at
      END
    RETURNING count, reset_at
  `;
  return (rows[0]?.count ?? 1) <= limit;
}
