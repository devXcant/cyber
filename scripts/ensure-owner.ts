import { hashPassword } from "@cinder/auth";
import { env } from "@cinder/config";
import { closeDb, db } from "@cinder/db";
import { enqueueMail, sendOutbox } from "@cinder/mail";

async function main() {
  const cfg = env();
  const email = cfg.bootstrapEmail.trim().toLowerCase();
  const password = cfg.bootstrapPassword;
  const sql = db();
  const passwordHash = await hashPassword(password);
  const orgs = await sql<{ id: string; name: string }[]>`
    SELECT id, name FROM organizations ORDER BY created_at ASC LIMIT 1
  `;
  let orgId = orgs[0]?.id;
  if (!orgId) throw new Error("no organization");
  const users = await sql<{ id: string }[]>`SELECT id FROM users WHERE email = ${email}`;
  let userId = users[0]?.id;
  if (!userId) {
    const created = await sql<{ id: string }[]>`
      INSERT INTO users (email, password_hash, name)
      VALUES (${email}, ${passwordHash}, ${"Owner"})
      RETURNING id
    `;
    userId = created[0]?.id;
  } else {
    await sql`UPDATE users SET password_hash = ${passwordHash}, disabled_at = null WHERE id = ${userId}`;
  }
  if (!userId) throw new Error("user failed");
  await sql`
    INSERT INTO memberships (organization_id, user_id, role_id)
    VALUES (${orgId}, ${userId}, ${"owner"})
    ON CONFLICT (organization_id, user_id) DO UPDATE SET role_id = ${"owner"}
  `;
  await sql`
    INSERT INTO emergency_contacts (organization_id, name, email)
    VALUES (${orgId}, ${"Owner"}, ${email})
    ON CONFLICT (organization_id, email) DO UPDATE SET name = ${"Owner"}
  `;
  await sql`DELETE FROM rate_limits WHERE key LIKE ${`login:%:${email}`}`;
  await enqueueMail({
    organizationId: orgId,
    kind: "welcome",
    to: email,
    subject: "Cinder is live",
    html: `<p>Cinder can reach this inbox.</p><p>Desk: ${cfg.appUrl}</p>`,
  });
  const out = await sendOutbox(10);
  process.stdout.write(`owner ${email} org ${orgs[0]?.name} mail sent ${out.sent} failed ${out.failed} skipped ${out.skipped}\n`);
}

main()
  .catch((err) => {
    process.stderr.write(`${err instanceof Error ? err.message : err}\n`);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
