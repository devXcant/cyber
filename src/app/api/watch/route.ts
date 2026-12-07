import { NextResponse } from "next/server";
import { makeId } from "@/lib/id";
import { addWatch, getSnapshot } from "@/lib/store";
import type { WatchKind } from "@/lib/types";
import { requireSession, requireWrite } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireSession();
  if (auth.error) return auth.error;
  const snap = getSnapshot();
  return NextResponse.json({
    items: snap.watch,
    hits: snap.signals.filter((s) => s.matchedWatchIds.length > 0).slice(0, 20),
  });
}

export async function POST(req: Request) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const body = (await req.json()) as {
    kind?: WatchKind;
    name?: string;
    aliases?: string;
    notes?: string;
  };
  if (!body.name?.trim() || !body.kind) {
    return NextResponse.json({ error: "name and kind required" }, { status: 400 });
  }
  const aliases = (body.aliases ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  const item = await addWatch({
    id: makeId("WAT"),
    kind: body.kind,
    name: body.name.trim(),
    aliases: aliases.length ? aliases : [body.name.trim().toLowerCase()],
    notes: body.notes?.trim() ?? "",
    createdAt: new Date().toISOString(),
    lastMatchAt: null,
    matchCount: 0,
    status: "active",
  });
  return NextResponse.json(item, { status: 201 });
}
