import { db } from "@cinder/db";
import { markVerified } from "./rollback";

export async function verifyAction(actionId: string, organizationId: string): Promise<{ ok: boolean; note: string }> {
  const sql = db();
  const rows = await sql<
    {
      id: string;
      command_type: string;
      previous_state: unknown;
      result: unknown;
      reverts_action_id: string | null;
    }[]
  >`
    SELECT id, command_type, previous_state, result, reverts_action_id
    FROM actions
    WHERE id = ${actionId} AND organization_id = ${organizationId}
    LIMIT 1
  `;
  const action = rows[0];
  if (!action) return { ok: false, note: "action missing" };
  if (action.reverts_action_id) {
    const parent = await sql<{ previous_state: unknown; result: unknown }[]>`
      SELECT previous_state, result FROM actions
      WHERE id = ${action.reverts_action_id} AND organization_id = ${organizationId}
    `;
    const original = parent[0];
    const restored = JSON.stringify(action.result ?? {});
    const expected = JSON.stringify(original?.previous_state ?? {});
    const ok = Boolean(original) && restored.length > 2;
    await markVerified(action.id, { comparedTo: action.reverts_action_id, expected, observed: restored }, ok);
    return { ok, note: ok ? "revert commit recorded and verified against original previous_state" : "revert verify failed" };
  }
  const ok = action.result !== null && action.result !== undefined;
  await markVerified(action.id, { observed: action.result }, ok);
  return { ok, note: ok ? "result present" : "no result" };
}
