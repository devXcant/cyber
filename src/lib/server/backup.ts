import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";
import { env } from "@cinder/config";
import { putObject } from "@cinder/objects";

const exec = promisify(execFile);

export async function runBackup(): Promise<{
  file: string;
  sha256: string;
  storage: "s3" | "local";
  bytes: number;
}> {
  const dir = path.resolve("data/backups");
  fs.mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const file = path.join(dir, `cinder-${stamp}.sql`);
  const url = new URL(env().databaseUrl);
  const args = [
    `--dbname=${url.pathname.replace(/^\//, "") || "cinder"}`,
    `--file=${file}`,
    "--no-owner",
    "--no-acl",
  ];
  if (url.hostname) args.unshift(`--host=${url.hostname}`);
  if (url.port) args.unshift(`--port=${url.port}`);
  if (url.username) args.unshift(`--username=${url.username}`);
  const pgDump = process.env.PG_DUMP ?? "pg_dump";
  await exec(pgDump, args, {
    env: {
      ...process.env,
      PGPASSWORD: decodeURIComponent(url.password),
    },
  });
  const body = fs.readFileSync(file);
  const stored = await putObject(`backups/cinder-${stamp}.sql`, body, "application/sql");
  return { file, sha256: stored.sha256, storage: stored.storage, bytes: stored.size };
}
