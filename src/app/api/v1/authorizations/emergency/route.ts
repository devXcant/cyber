import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { env } from "@cinder/config";
import { db } from "@cinder/db";
import { notifyOrgAdmins, sendOutbox } from "@cinder/mail";
import { QUEUES, enqueue } from "@cinder/queue";
import { audit } from "@cinder/security";
import { EMERGENCY_MAX_MINUTES, EMERGENCY_SCOPES } from "@cinder/types";
import { clientIp, requireAdmin } from "@/lib/server/guard";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireAdmin();
  if (auth.error) return auth.error;
  const body = (await req.json().catch(() => ({}))) as {
    caseId?: string;
    incidentId?: string;
    hostId?: string;
    scopes?: string[];
    minutes?: number;
    reason?: string;
  };
  const reason = body.reason?.trim() ?? "";
  if (reason.length < 20) {
    return NextResponse.json({ error: "emergency reason must be at least 20 characters" }, { status: 400 });
  }
  if (!body.caseId || !body.incidentId || !body.hostId || !body.scopes?.length) {
    return NextResponse.json({ error: "caseId, incidentId, hostId, scopes required" }, { status: 400 });
  }
  if (body.scopes.some((s) => !(EMERGENCY_SCOPES as readonly string[]).includes(s))) {
    return NextResponse.json({ error: "emergency grants only allow a tight scope set" }, { status: 400 });
  }
  const minutes = Math.min(Math.max(body.minutes ?? 15, 5), EMERGENCY_MAX_MINUTES);
  const sql = db();
  const org = auth.session.organizationId;
  const caseRow = await sql<{ id: string; display_id: string }[]>`
    SELECT id, display_id FROM cases
    WHERE organization_id = ${org} AND (id::text = ${body.caseId} OR display_id = ${body.caseId})
  `;
  const incidentRow = await sql<{ id: string; case_id: string; display_id: string }[]>`
    SELECT id, case_id, display_id FROM incidents
    WHERE organization_id = ${org} AND (id::text = ${body.incidentId} OR display_id = ${body.incidentId})
  `;
  const hostRow = await sql<{ id: string; display_id: string; name: string }[]>`
    SELECT id, display_id, name FROM hosts
    WHERE organization_id = ${org} AND (id::text = ${body.hostId} OR display_id = ${body.hostId})
  `;
  if (!caseRow[0] || !incidentRow[0] || !hostRow[0]) {
    return NextResponse.json({ error: "case, incident, or host not found in this organization" }, { status: 404 });
  }
  if (incidentRow[0].case_id !== caseRow[0].id) {
    return NextResponse.json({ error: "incident is not on that case" }, { status: 400 });
  }
  const expiresAt = new Date(Date.now() + minutes * 60 * 1000);
  const nonce = randomBytes(16).toString("hex");
  const rows = await sql`
    INSERT INTO authorization_grants (
      organization_id, case_id, incident_id, host_id, expires_at, scopes, nonce,
      status, kind, reason, requested_by
    ) VALUES (
      ${org}, ${caseRow[0].id}, ${incidentRow[0].id}, ${hostRow[0].id},
      ${expiresAt}, ${body.scopes}, ${nonce}, ${"PENDING"}, ${"emergency"},
      ${reason}, ${auth.session.userId}
    )
    RETURNING *
  `;
  const item = rows[0];
  await audit({
    session: auth.session,
    action: "authorization.emergency.request",
    entityType: "authorization_grant",
    entityId: item?.id,
    ip: clientIp(req),
    after: { scopes: body.scopes, minutes, reason, hostId: hostRow[0].id },
  });
  await sql`
    INSERT INTO notifications (organization_id, kind, title, body)
    VALUES (
      ${org}, ${"AUTHORIZATION_REQUEST"}, ${"EMERGENCY authorization requested"},
      ${reason}
    )
  `;
  const app = env().appUrl;
  await notifyOrgAdmins({
    organizationId: org,
    kind: "AUTHORIZATION_REQUEST",
    subject: `Cinder emergency grant · ${hostRow[0].display_id}`,
    html: `<p>Emergency authorization requested by ${auth.session.email}.</p>
<p><strong>Host</strong> ${hostRow[0].name} (${hostRow[0].display_id})</p>
<p><strong>Case</strong> ${caseRow[0].display_id} · <strong>Incident</strong> ${incidentRow[0].display_id}</p>
<p><strong>Scopes</strong> ${body.scopes.join(", ")}</p>
<p><strong>Expires in</strong> ${minutes} minutes after approval</p>
<p><strong>Reason</strong> ${reason}</p>
<p>Owner must ALLOW or DENY: <a href="${app}/authorizations">${app}/authorizations</a></p>
<p>This is not a standing grant. It dies on expiry or revoke.</p>`,
  });
  const queued = await enqueue(QUEUES.mail, { kind: "flush" });
  if (!queued) await sendOutbox(20);
  return NextResponse.json(item, { status: 201 });
}
