import { Resend } from "resend";
import { env } from "@cinder/config";
import { db } from "@cinder/db";

export type MailDraft = {
  organizationId?: string | null;
  kind: string;
  to: string;
  subject: string;
  html: string;
};

export async function enqueueMail(draft: MailDraft): Promise<string> {
  const sql = db();
  const rows = await sql<{ id: string }[]>`
    INSERT INTO mail_outbox (organization_id, kind, to_email, subject, html)
    VALUES (
      ${draft.organizationId ?? null}, ${draft.kind}, ${draft.to}, ${draft.subject}, ${draft.html}
    )
    RETURNING id
  `;
  const id = rows[0]?.id;
  if (!id) throw new Error("mail enqueue failed");
  return id;
}

export async function sendOutbox(limit = 20): Promise<{ sent: number; failed: number; skipped: number }> {
  const cfg = env();
  const sql = db();
  const rows = await sql<{
    id: string;
    to_email: string;
    subject: string;
    html: string;
    attempts: number;
  }[]>`
    SELECT id, to_email, subject, html, attempts
    FROM mail_outbox
    WHERE status = ${"pending"}
    ORDER BY created_at ASC
    LIMIT ${limit}
  `;
  if (!cfg.resendApiKey || !cfg.resendFrom) {
    return { sent: 0, failed: 0, skipped: rows.length };
  }
  const resend = new Resend(cfg.resendApiKey);
  let sent = 0;
  let failed = 0;
  for (const row of rows) {
    try {
      const result = await resend.emails.send({
        from: cfg.resendFrom,
        to: row.to_email,
        subject: row.subject,
        html: row.html,
      });
      if (result.error) throw new Error(result.error.message);
      await sql`
        UPDATE mail_outbox
        SET status = ${"sent"}, provider_id = ${result.data?.id ?? null},
            sent_at = now(), attempts = ${row.attempts + 1}, error = null
        WHERE id = ${row.id}
      `;
      sent += 1;
    } catch (err) {
      const message = err instanceof Error ? err.message : "send failed";
      await sql`
        UPDATE mail_outbox
        SET attempts = ${row.attempts + 1}, error = ${message},
            status = ${row.attempts + 1 >= 8 ? "failed" : "pending"}
        WHERE id = ${row.id}
      `;
      failed += 1;
    }
  }
  return { sent, failed, skipped: 0 };
}

export async function notifyOrgAdmins(input: {
  organizationId: string;
  kind: string;
  subject: string;
  html: string;
}): Promise<number> {
  const sql = db();
  const users = await sql<{ email: string }[]>`
    SELECT u.email::text AS email
    FROM memberships m
    JOIN users u ON u.id = m.user_id
    WHERE m.organization_id = ${input.organizationId}
      AND m.role_id IN ('owner', 'admin')
      AND u.disabled_at IS NULL
  `;
  const contacts = await sql<{ email: string }[]>`
    SELECT email FROM emergency_contacts WHERE organization_id = ${input.organizationId}
  `;
  const seen = new Set<string>();
  let n = 0;
  for (const row of [...users, ...contacts]) {
    const email = row.email.trim().toLowerCase();
    if (!email || seen.has(email)) continue;
    seen.add(email);
    await enqueueMail({
      organizationId: input.organizationId,
      kind: input.kind,
      to: email,
      subject: input.subject,
      html: input.html,
    });
    n += 1;
  }
  return n;
}
