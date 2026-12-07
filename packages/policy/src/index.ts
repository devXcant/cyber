import { EMERGENCY_SCOPES, type Scope } from "@cinder/types";

export type PolicyInput = {
  organizationId: string;
  caseId?: string | null;
  incidentId?: string | null;
  hostId?: string | null;
  authorizationId?: string | null;
  grantStatus?: string | null;
  grantExpiresAt?: Date | null;
  grantRevokedAt?: Date | null;
  grantOrgId?: string | null;
  grantHostId?: string | null;
  grantScopes?: string[];
  grantKind?: string | null;
  requestedScope: Scope;
};

export type PolicyDecision = {
  allow: boolean;
  reason: string;
};

export function evaluate(input: PolicyInput): PolicyDecision {
  if (!input.authorizationId || !input.grantStatus) {
    return { allow: false, reason: "no authorization grant" };
  }
  if (input.grantOrgId !== input.organizationId) {
    return { allow: false, reason: "grant organization mismatch" };
  }
  if (input.hostId && input.grantHostId && input.grantHostId !== input.hostId) {
    return { allow: false, reason: "grant host mismatch" };
  }
  if (input.grantStatus !== "ACTIVE" && input.grantStatus !== "APPROVED") {
    return { allow: false, reason: `grant status ${input.grantStatus}` };
  }
  if (input.grantRevokedAt) {
    return { allow: false, reason: "grant revoked" };
  }
  if (input.grantExpiresAt && input.grantExpiresAt.getTime() <= Date.now()) {
    return { allow: false, reason: "grant expired" };
  }
  if (!input.grantScopes?.includes(input.requestedScope)) {
    return { allow: false, reason: "scope not granted" };
  }
  if (input.grantKind === "emergency") {
    if (!(EMERGENCY_SCOPES as readonly string[]).includes(input.requestedScope)) {
      return { allow: false, reason: "scope not permitted on emergency grant" };
    }
  }
  return { allow: true, reason: "allow" };
}
