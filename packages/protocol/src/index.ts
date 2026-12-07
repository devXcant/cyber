import type { CommandType, Scope } from "@cinder/types";
import { COMMAND_TYPES } from "@cinder/types";

export type AgentCommand = {
  commandId: string;
  caseId: string;
  incidentId: string;
  hostId: string;
  authorizationId: string;
  timestamp: string;
  nonce: string;
  scope: Scope;
  signature: string;
  type: CommandType;
  payload: Record<string, unknown>;
};

export type Heartbeat = {
  agentId: string;
  hostId: string;
  version: string;
  timestamp: string;
  signature: string;
};

export function isCommandType(value: string): value is CommandType {
  return (COMMAND_TYPES as readonly string[]).includes(value);
}

export const SCOPE_FOR_COMMAND: Record<CommandType, Scope> = {
  GET_SYSTEM_INFO: "READ_SYSTEM_INFO",
  GET_PROCESS_LIST: "READ_PROCESSES",
  GET_NETWORK_STATE: "READ_NETWORK_STATE",
  GET_SECURITY_LOGS: "READ_SECURITY_LOGS",
  COLLECT_FORENSIC_ARTIFACT: "COLLECT_FORENSIC_ARTIFACT",
  STOP_DECLARED_PROCESS: "STOP_DECLARED_PROCESS",
  QUARANTINE_DECLARED_ARTIFACT: "QUARANTINE_DECLARED_ARTIFACT",
  ISOLATE_ENDPOINT: "ISOLATE_ENDPOINT",
  RESTORE_NETWORK: "RESTORE_NETWORK",
  RESTORE_DECLARED_ARTIFACT: "RESTORE_DECLARED_ARTIFACT",
};

export const INVERSE_COMMAND: Partial<Record<CommandType, CommandType>> = {
  ISOLATE_ENDPOINT: "RESTORE_NETWORK",
  RESTORE_NETWORK: "ISOLATE_ENDPOINT",
  QUARANTINE_DECLARED_ARTIFACT: "RESTORE_DECLARED_ARTIFACT",
  RESTORE_DECLARED_ARTIFACT: "QUARANTINE_DECLARED_ARTIFACT",
};

export function inverseCommand(type: CommandType): CommandType | null {
  return INVERSE_COMMAND[type] ?? null;
}
