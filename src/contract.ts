export interface EscrowSettlementClient {
  lockFunds(escalationId: string, amountUsdc: number): Promise<void>;
  assignTaker(escalationId: string, takerHumanId: string): Promise<void>;
  recordSubmission(escalationId: string, responseHash: string): Promise<void>;
  releaseToTaker(escalationId: string): Promise<void>;
  refundToAgent(escalationId: string, reason: string): Promise<void>;
  penalizeTaker(escalationId: string, takerHumanId: string): Promise<void>;
}

export class NoopEscrowSettlementClient implements EscrowSettlementClient {
  async lockFunds(_escalationId: string, _amountUsdc: number): Promise<void> {}
  async assignTaker(_escalationId: string, _takerHumanId: string): Promise<void> {}
  async recordSubmission(_escalationId: string, _responseHash: string): Promise<void> {}
  async releaseToTaker(_escalationId: string): Promise<void> {}
  async refundToAgent(_escalationId: string, _reason: string): Promise<void> {}
  async penalizeTaker(_escalationId: string, _takerHumanId: string): Promise<void> {}
}
