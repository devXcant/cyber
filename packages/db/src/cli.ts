import { closeDb } from "./client";
import { migrate } from "./migrate";
import { seedPlaybooks } from "./seed";

async function main() {
  const cmd = process.argv[2] ?? "migrate";
  if (cmd === "migrate") {
    const ran = await migrate();
    process.stdout.write(ran.length ? `migrated ${ran.join(", ")}\n` : "migrations up to date\n");
    return;
  }
  if (cmd === "playbooks") {
    await seedPlaybooks();
    process.stdout.write("playbooks seeded\n");
    return;
  }
  process.stderr.write("usage: db migrate|playbooks\n");
  process.exitCode = 1;
}

main()
  .catch((err) => {
    process.stderr.write(`${err instanceof Error ? err.message : err}\n`);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
