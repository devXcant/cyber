import type { Role } from "@cinder/types";
import { roleAtLeast } from "@cinder/types";

export function canWrite(role: Role): boolean {
  return roleAtLeast(role, "operator");
}

export function canAdmin(role: Role): boolean {
  return roleAtLeast(role, "admin");
}

export function canSeeLab(role: Role): boolean {
  return roleAtLeast(role, "operator");
}

export function canSeeAudit(role: Role): boolean {
  return true;
}

export function canOwner(role: Role): boolean {
  return role === "owner";
}
