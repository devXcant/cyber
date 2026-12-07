export const ROLES = ["owner", "admin", "operator", "member", "auditor"] as const;
export type Role = (typeof ROLES)[number];

export const CASE_STATUSES = [
  "draft",
  "active",
  "contained",
  "restored",
  "billed",
  "closed",
] as const;
export type CaseStatus = (typeof CASE_STATUSES)[number];

export const INCIDENT_STATUSES = ["open", "investigating", "contained", "resolved"] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

export const SEVERITIES = ["critical", "high", "medium", "low", "info"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const ASSET_KINDS = ["company", "os", "app", "server", "product", "host"] as const;
export type AssetKind = (typeof ASSET_KINDS)[number];

export const ASSET_STATUSES = ["active", "paused"] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

export const GRANT_STATUSES = [
  "PENDING",
  "APPROVED",
  "ACTIVE",
  "EXPIRED",
  "REVOKED",
  "DENIED",
] as const;
export type GrantStatus = (typeof GRANT_STATUSES)[number];

export const SCOPES = [
  "READ_SYSTEM_INFO",
  "READ_PROCESSES",
  "READ_NETWORK_STATE",
  "READ_SERVICES",
  "READ_SECURITY_LOGS",
  "READ_APPLICATION_LOGS",
  "READ_DECLARED_FILES",
  "COLLECT_FORENSIC_ARTIFACT",
  "STOP_DECLARED_PROCESS",
  "QUARANTINE_DECLARED_ARTIFACT",
  "ISOLATE_ENDPOINT",
  "RESTORE_NETWORK",
  "DISABLE_DECLARED_ACCOUNT",
  "RESTORE_ACCOUNT",
  "ROTATE_DECLARED_CREDENTIAL",
  "APPLY_APPROVED_PATCH",
  "RESTART_DECLARED_SERVICE",
  "RESTORE_DECLARED_ARTIFACT",
] as const;
export type Scope = (typeof SCOPES)[number];

export const COMMAND_TYPES = [
  "GET_SYSTEM_INFO",
  "GET_PROCESS_LIST",
  "GET_NETWORK_STATE",
  "GET_SECURITY_LOGS",
  "COLLECT_FORENSIC_ARTIFACT",
  "STOP_DECLARED_PROCESS",
  "QUARANTINE_DECLARED_ARTIFACT",
  "RESTORE_DECLARED_ARTIFACT",
  "ISOLATE_ENDPOINT",
  "RESTORE_NETWORK",
] as const;
export type CommandType = (typeof COMMAND_TYPES)[number];

export const GRANT_KINDS = ["standard", "emergency"] as const;
export type GrantKind = (typeof GRANT_KINDS)[number];

export const EMERGENCY_SCOPES = [
  "READ_SYSTEM_INFO",
  "READ_PROCESSES",
  "READ_NETWORK_STATE",
  "READ_SECURITY_LOGS",
  "STOP_DECLARED_PROCESS",
  "QUARANTINE_DECLARED_ARTIFACT",
  "ISOLATE_ENDPOINT",
  "RESTORE_NETWORK",
] as const;

export const EMERGENCY_MAX_MINUTES = 30;

export type SessionContext = {
  userId: string;
  email: string;
  name: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  role: Role;
};

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

export function roleAtLeast(role: Role, minimum: Role): boolean {
  return ROLES.indexOf(role) <= ROLES.indexOf(minimum);
}
