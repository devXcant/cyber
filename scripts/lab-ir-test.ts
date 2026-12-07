import { assess, contain, grantAccess, peek, plantCanary, requestAccess } from "../src/lib/operator";
import fs from "node:fs";
import path from "node:path";

const STATE = path.join(process.cwd(), "data", "operator.json");

function reset() {
  fs.writeFileSync(
    STATE,
    JSON.stringify(
      {
        callsign: "ayor",
        hostname: "lab",
        platform: "darwin",
        phase: "watching",
        grantedAt: null,
        releaseKey: null,
        findings: [],
        log: [],
        updatedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
}

async function main() {
  reset();
  const planted = plantCanary();
  const requested = requestAccess();
  const live = JSON.parse(fs.readFileSync(STATE, "utf8")) as { releaseKey: string | null };
  if (!live.releaseKey) throw new Error("no release key");
  const granted = grantAccess(live.releaseKey);
  const assessed = await assess();
  const held = await contain();
  const after = peek();
  const canary = after.findings.some((f) => f.kind === "process");
  const marker = after.findings.some((f) => f.kind === "marker");
  process.stdout.write(
    [
      `plant ${planted.phase} findings ${planted.findings.length}`,
      `request ${requested.phase}`,
      `grant ${granted.phase} ${granted.grantedAt ? "open" : "closed"}`,
      `assess ${assessed.findings.map((f) => f.title).join(" · ")}`,
      `contain ${held.phase}`,
      `after canary=${canary} marker=${marker}`,
    ].join("\n") + "\n",
  );
  if (held.phase !== "contained" || canary || marker) process.exitCode = 1;
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.message : err}\n`);
  process.exitCode = 1;
});
