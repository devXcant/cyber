import { NextResponse } from "next/server";
import { patchWatch } from "@/lib/store";
import type { WatchStatus } from "@/lib/types";
import { requireWrite } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const { id } = await ctx.params;
  const body = (await req.json()) as { status?: WatchStatus; notes?: string };
  const item = await patchWatch(id, body);
  if (!item) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json(item);
}
