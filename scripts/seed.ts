import { env } from "@cinder/config";
import { hashPassword } from "@cinder/auth";
import { closeDb, db, displayId, importJson, migrate, seedPlaybooks, slugify } from "@cinder/db";

async function main() {
  const ran = await migrate();
  process.stdout.write(ran.length ? `migrated ${ran.join(", ")}\n` : "migrations up to date\n");
  await seedPlaybooks();
  const cfg = env();
  const sql = db();
  const email = cfg.bootstrapEmail.trim().toLowerCase();
  const existing = await sql<{ id: string }[]>`
    SELECT id FROM users WHERE email = ${email}
  `;
  const orgs = await sql<{ id: string }[]>`
    SELECT id FROM organizations ORDER BY created_at ASC LIMIT 1
  `;
  let orgId = orgs[0]?.id;
  if (!orgId) {
    const orgRows = await sql<{ id: string }[]>`
      INSERT INTO organizations (display_id, name, slug)
      VALUES (${displayId("ORG")}, ${cfg.bootstrapOrg}, ${slugify(cfg.bootstrapOrg)})
      RETURNING id
    `;
    orgId = orgRows[0]?.id;
  }
  if (!orgId) throw new Error("failed to create bootstrap org");
  const passwordHash = await hashPassword(cfg.bootstrapPassword);
  if (!existing[0]) {
    const userRows = await sql<{ id: string }[]>`
      INSERT INTO users (email, password_hash, name)
      VALUES (${email}, ${passwordHash}, ${"Owner"})
      RETURNING id
    `;
    const userId = userRows[0]?.id;
    if (!userId) throw new Error("failed to create bootstrap user");
    await sql`
      INSERT INTO memberships (organization_id, user_id, role_id)
      VALUES (${orgId}, ${userId}, ${"owner"})
    `;
    process.stdout.write(`created ${email} owner of ${cfg.bootstrapOrg}\n`);
  } else {
    await sql`UPDATE users SET password_hash = ${passwordHash}, disabled_at = null WHERE id = ${existing[0].id}`;
    await sql`
      INSERT INTO memberships (organization_id, user_id, role_id)
      VALUES (${orgId}, ${existing[0].id}, ${"owner"})
      ON CONFLICT (organization_id, user_id) DO UPDATE SET role_id = ${"owner"}
    `;
    process.stdout.write(`updated ${email}\n`);
  }
  const org = await sql<{ id: string }[]>`SELECT id FROM organizations ORDER BY created_at ASC LIMIT 1`;
  if (org[0]) {
    const stats = await importJson(org[0].id);
    process.stdout.write(`imported assets ${stats.assets} signals ${stats.signals} cases ${stats.cases}\n`);
  }
}

main()
  .catch((err) => {
    process.stderr.write(`${err instanceof Error ? err.message : err}\n`);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
