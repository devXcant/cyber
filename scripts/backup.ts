import { runBackup } from "../src/lib/server/backup";

async function main() {
  const result = await runBackup();
  process.stdout.write(`${result.storage} ${result.sha256} ${result.bytes}\n`);
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.message : err}\n`);
  process.exitCode = 1;
});
