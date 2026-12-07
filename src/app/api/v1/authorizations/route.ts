import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { env } from "@cinder/config";
import { db } from "@cinder/db";
import { notifyOrgAdmins, sendOutbox } from "@cinder/mail";
import { QUEUES, enqueue } from "@cinder/queue";
import { audit } from "@cinder/security";
import { SCOPES } from "@cinder/types";
import { clientIp, requireWrite } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const sql = db();
  const items = await sql`
    SELECT * FROM authorization_grants
    WHERE organization_id = ${auth.session.organizationId}
    ORDER BY created_at DESC
    LIMIT 100
  `;
  return NextResponse.json({ items });
}

export async function POST(req: Request) {
  const auth = await requireWrite();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as {
    caseId?: string;
    incidentId?: string;
    hostId?: string;
    scopes?: string[];
    hours?: number;
  };
  if (!body.caseId || !body.incidentId || !body.hostId || !body.scopes?.length) {
    return NextResponse.json({ error: "caseId, incidentId, hostId, scopes required" }, { status: 400 });
  }
  if (body.scopes.some((s) => !(SCOPES as readonly string[]).includes(s))) {
    return NextResponse.json({ error: "invalid scope" }, { status: 400 });
  }
  const sql = db();
  const org = auth.session.organizationId;
  const caseRow = await sql<{ id: string }[]>`
    SELECT id FROM cases WHERE organization_id = ${org} AND (id::text = ${body.caseId} OR display_id = ${body.caseId})
  `;
  const incidentRow = await sql<{ id: string; case_id: string }[]>`
    SELECT id, case_id FROM incidents
    WHERE organization_id = ${org} AND (id::text = ${body.incidentId} OR display_id = ${body.incidentId})
  `;
  const hostRow = await sql<{ id: string }[]>`
    SELECT id FROM hosts WHERE organization_id = ${org} AND (id::text = ${body.hostId} OR display_id = ${body.hostId})
  `;
  if (!caseRow[0] || !incidentRow[0] || !hostRow[0]) {
    return NextResponse.json({ error: "case, incident, or host not found in this organization" }, { status: 404 });
  }
  if (incidentRow[0].case_id !== caseRow[0].id) {
    return NextResponse.json({ error: "incident is not on that case" }, { status: 400 });
  }
  const expiresAt = new Date(Date.now() + (body.hours ?? 4) * 60 * 60 * 1000);
  const nonce = randomBytes(16).toString("hex");
  const rows = await sql`
    INSERT INTO authorization_grants (
      organization_id, case_id, incident_id, host_id, expires_at, scopes, nonce,
      status, kind, requested_by
    ) VALUES (
      ${org}, ${caseRow[0].id}, ${incidentRow[0].id}, ${hostRow[0].id},
      ${expiresAt}, ${body.scopes}, ${nonce}, ${"PENDING"}, ${"standard"},
      ${auth.session.userId}
    )
    RETURNING *
  `;
  const item = rows[0];
  await audit({
    session: auth.session,
    action: "authorization.request",
    entityType: "authorization_grant",
    entityId: item?.id,
    ip: clientIp(req),
    after: { scopes: body.scopes, hostId: hostRow[0].id },
  });
  await sql`
    INSERT INTO notifications (organization_id, kind, title, body)
    VALUES (
      ${org}, ${"AUTHORIZATION_REQUEST"}, ${"Authorization requested"},
      ${`Scopes ${body.scopes.join(", ")} on host ${hostRow[0].id}`}
    )
  `;
  const app = env().appUrl;
  await notifyOrgAdmins({
    organizationId: org,
    kind: "AUTHORIZATION_REQUEST",
    subject: "Cinder authorization requested",
    html: `<p>${auth.session.email} requested access.</p>
<p>Scopes: ${body.scopes.join(", ")}</p>
<p><a href="${app}/authorizations">${app}/authorizations</a></p>`,
  });
  const queued = await enqueue(QUEUES.mail, { kind: "flush" });
  if (!queued) await sendOutbox(20);
  return NextResponse.json(item, { status: 201 });
}
