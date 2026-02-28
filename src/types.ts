export type EscalationState =
  | "OPEN"
  | "FUNDED"
  | "TAKEN"
  | "SUBMITTED"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED";

export interface EscalationCreateInput {
  requesterAgentId: string;
  taskUri: string;
  taskHash?: string;
  willingnessToPayUsdc: number;
  responseTimeoutSeconds: number;
  useManagedS3?: boolean;
}

export interface EscalationSubmissionInput {
  responseUri: string;
  responseHash?: string;
}

export interface Escalation {
  id: string;
  requesterAgentId: string;
  taskUri: string;
  taskHash: string;
  willingnessToPayUsdc: number;
  responseTimeoutSeconds: number;
  useManagedS3: boolean;
  state: EscalationState;
  takerHumanId?: string;
  createdAtMs: number;
  fundedAtMs?: number;
  takenAtMs?: number;
  submitByMs?: number;
  submittedAtMs?: number;
  responseUri?: string;
  responseHash?: string;
  terminalReason?: string;
}

export interface X402RequiredPayload {
  version: "x402-v2";
  facilitatorUrl: string;
  chain: string;
  asset: string;
  amountUsdc: number;
  reason: string;
}
