import { planInvestigation } from "../packages/ai/src/index";

async function main() {
  const plan = await planInvestigation({
    incident: {
      displayId: "INC-TEST",
      title: "Public KEV match on watched Linux kernel",
      severity: "high",
      status: "open",
      source: "cisa-kev",
    },
    caseTitle: "Phase 1 proof case",
    assets: ["Ubuntu", "linux kernel"],
    vulns: [{ cve: "CVE-2025-39682", title: "Linux Kernel Improper Check", severity: "high" }],
    findings: [],
    signals: [{ title: "CISA KEV Linux kernel", source: "cisa-kev", cves: ["CVE-2025-39682"] }],
  });
  process.stdout.write(
    `${plan.model} ${plan.severity} ${plan.confidence} ${plan.requestedCommands.join(",")} ${plan.summary.slice(0, 160)}\n`,
  );
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.message : err}\n`);
  process.exitCode = 1;
});
