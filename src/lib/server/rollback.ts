import { createHash } from "node:crypto";
import { db } from "@cinder/db";
import { inverseCommand, isCommandType } from "@cinder/protocol";
import type { CommandType } from "@cinder/types";

export type ActionCommit = {
  id: string;
  organization_id: string;
  case_id: string | null;
  incident_id: string | null;
  host_id: string | null;
  authorization_id: string | null;
  job_id: string | null;
  actor_user_id: string | null;
  command_type: string;
  previous_state: unknown;
  requested_state: unknown;
  result: unknown;
  rollback: unknown;
  rollback_status: string | null;
  reverts_action_id: string | null;
  commit_hash: string | null;
  verified_at: Date | null;
};

export function commitHash(input: {
  commandType: string;
  previousState: unknown;
  requestedState: unknown;
  result: unknown;
}): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        commandType: input.commandType,
        previousState: input.previousState,
        requestedState: input.requestedState,
        result: input.result,
      }),
    )
    .digest("hex");
}

export function rollbackPlan(commandType: string, previousState: unknown): {
  reversible: boolean;
  inverse: CommandType | null;
  payload: Record<string, unknown>;
  reason: string;
} {
  if (!isCommandType(commandType)) {
    return { reversible: false, inverse: null, payload: {}, reason: "unknown command" };
  }
  const inverse = inverseCommand(commandType);
  if (!inverse) {
    return {
      reversible: false,
      inverse: null,
      payload: {},
      reason: `${commandType} has no inverse — like a merge commit you cannot revert automatically`,
    };
  }
  const prev = previousState && typeof previousState === "object" ? (previousState as Record<string, unknown>) : {};
  return {
    reversible: true,
    inverse,
    payload: { restore: prev, reason: "revert" },
    reason: `revert ${commandType} → ${inverse}`,
  };
}

export async function recordAction(input: {
  organizationId: string;
  caseId?: string | null;
  incidentId?: string | null;
  hostId?: string | null;
  authorizationId?: string | null;
  jobId?: string | null;
  actorUserId?: string | null;
  commandType: string;
  previousState: unknown;
  requestedState: unknown;
  result: unknown;
  revertsActionId?: string | null;
  parentActionId?: string | null;
}): Promise<ActionCommit> {
  const plan = rollbackPlan(input.commandType, input.previousState);
  const hash = commitHash({
    commandType: input.commandType,
    previousState: input.previousState,
    requestedState: input.requestedState,
    result: input.result,
  });
  const sql = db();
  const rows = await sql<ActionCommit[]>`
    INSERT INTO actions (
      organization_id, case_id, incident_id, host_id, authorization_id, job_id,
      actor_user_id, command_type, previous_state, requested_state, result,
      rollback, rollback_status, reverts_action_id, parent_action_id, commit_hash
    ) VALUES (
      ${input.organizationId}, ${input.caseId ?? null}, ${input.incidentId ?? null},
      ${input.hostId ?? null}, ${input.authorizationId ?? null}, ${input.jobId ?? null},
      ${input.actorUserId ?? null}, ${input.commandType},
      ${JSON.stringify(input.previousState ?? null)}::jsonb,
      ${JSON.stringify(input.requestedState ?? null)}::jsonb,
      ${JSON.stringify(input.result ?? null)}::jsonb,
      ${JSON.stringify({ inverse: plan.inverse, payload: plan.payload, reason: plan.reason })}::jsonb,
      ${plan.reversible ? "available" : "irreversible"},
      ${input.revertsActionId ?? null}, ${input.parentActionId ?? null}, ${hash}
    )
    RETURNING *
  `;
  const row = rows[0];
  if (!row) throw new Error("action commit failed");
  return row;
}

export async function markVerified(actionId: string, result: unknown, ok: boolean): Promise<void> {
  const sql = db();
  await sql`
    UPDATE actions
    SET verified_at = now(),
        verify_result = ${JSON.stringify({ ok, result })}::jsonb,
        rollback_status = CASE
          WHEN ${ok} THEN rollback_status
          WHEN rollback_status = ${"available"} THEN ${"verify_failed"}
          ELSE rollback_status
        END
    WHERE id = ${actionId}
  `;
}
