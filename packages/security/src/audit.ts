import { db } from "@cinder/db";
import type { SessionContext } from "@cinder/types";

export type AuditInput = {
  session?: SessionContext | null;
  actorType?: "user" | "system" | "agent" | "ai";
  action: string;
  entityType: string;
  entityId?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  before?: unknown;
  after?: unknown;
};

export async function audit(input: AuditInput): Promise<void> {
  const sql = db();
  const before = input.before === undefined ? null : JSON.stringify(input.before);
  const after = input.after === undefined ? null : JSON.stringify(input.after);
  await sql`
    INSERT INTO audit_events (
      organization_id, actor_user_id, actor_type, action, entity_type, entity_id,
      ip, user_agent, before, after
    ) VALUES (
      ${input.session?.organizationId ?? null},
      ${input.session?.userId ?? null},
      ${input.actorType ?? (input.session ? "user" : "system")},
      ${input.action},
      ${input.entityType},
      ${input.entityId ?? null},
      ${input.ip ?? null},
      ${input.userAgent ?? null},
      ${before}::jsonb,
      ${after}::jsonb
    )
  `;
}
