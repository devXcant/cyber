import { NextResponse } from "next/server";
import { env } from "@cinder/config";
import { db } from "@cinder/db";
import { redisReady } from "@cinder/queue";
import { objectBackend } from "@cinder/objects";

export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  let postgres = false;
  try {
    await db()`SELECT 1`;
    postgres = true;
  } catch {
    postgres = false;
  }
  const redis = await redisReady();
  const status = postgres ? "ok" : "degraded";
  return NextResponse.json({
    status,
    instance: env().instanceId,
    postgres,
    redis,
    objects: objectBackend(),
    resend: Boolean(env().resendApiKey && env().resendFrom),
    gemini: Boolean(env().geminiApiKey),
    ms: Date.now() - started,
  });
}
