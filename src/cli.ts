import { ingestAll, ingestOne } from "./lib/ingest";
import { assess, contain, grantAccess, peek, plantCanary, requestAccess } from "./lib/operator";
import { buildPulse } from "./lib/pulse";
import { ALL_SOURCES, SOURCE_META } from "./lib/sources";
import { addWatch, getSnapshot } from "./lib/store";
import { makeId } from "./lib/id";
import type { SourceId, WatchKind } from "./lib/types";

async function main() {
  const [, , cmd, ...rest] = process.argv;
  if (!cmd || cmd === "help") {
    process.stdout.write(
      [
        "cinder ingest [--force] [source]",
        "cinder pulse",
        "cinder signals [--watch]",
        "cinder watch add <kind> <name>",
        "cinder agent peek|plant|request|grant|assess|contain",
        "",
      ].join("\n"),
    );
    return;
  }
  if (cmd === "ingest") {
    const force = rest.includes("--force");
    const source = rest.find((a) => !a.startsWith("--")) as SourceId | undefined;
    const run = source ? await ingestOne(source) : await ingestAll(force);
    process.stdout.write(`${run.id} ${run.status}\n`);
    for (const [k, v] of Object.entries(run.sourceStats)) {
      process.stdout.write(
        `  ${k.padEnd(14)} fetch ${v.fetched} new ${v.created}${v.error ? ` err ${v.error}` : ""}\n`,
      );
    }
    return;
  }
  if (cmd === "pulse") {
    process.stdout.write(`${JSON.stringify(buildPulse(), null, 2)}\n`);
    return;
  }
  if (cmd === "signals") {
    const watch = rest.includes("--watch");
    const items = getSnapshot().signals.filter((s) =>
      watch ? s.matchedWatchIds.length > 0 : true,
    );
    for (const s of items.slice(0, 30)) {
      process.stdout.write(
        `${s.id}  ${s.severity.padEnd(8)}  ${SOURCE_META[s.source].label.padEnd(18)}  ${s.title}\n`,
      );
    }
    return;
  }
  if (cmd === "watch" && rest[0] === "add") {
    const kind = rest[1] as WatchKind;
    const name = rest.slice(2).join(" ");
    if (!kind || !name) {
      process.stderr.write("usage: cinder watch add <company|os|app|server|product> <name>\n");
      process.exitCode = 1;
      return;
    }
    const item = await addWatch({
      id: makeId("WAT"),
      kind,
      name,
      aliases: [name.toLowerCase()],
      notes: "",
      createdAt: new Date().toISOString(),
      lastMatchAt: null,
      matchCount: 0,
      status: "active",
    });
    process.stdout.write(`${item.id} ${item.name}\n`);
    return;
  }
  if (cmd === "agent") {
    const action = rest[0];
    const state =
      action === "plant"
        ? plantCanary()
        : action === "request"
          ? requestAccess()
          : action === "grant"
            ? grantAccess(rest[1] ?? "")
            : action === "assess"
              ? await assess()
              : action === "contain"
                ? await contain()
                : peek();
    process.stdout.write(`${state.phase} ${state.callsign}@${state.hostname}\n`);
    for (const line of state.log.slice(-12)) {
      process.stdout.write(`  ${line.stream} ${line.text}\n`);
    }
    return;
  }
  process.stderr.write(`unknown command ${cmd}\n`);
  process.stderr.write(`sources: ${ALL_SOURCES.join(", ")}\n`);
  process.exitCode = 1;
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.message : err}\n`);
  process.exitCode = 1;
});
