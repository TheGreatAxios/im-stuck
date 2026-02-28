import type { Escalation, EscalationCreateInput, EscalationSubmissionInput } from "./types";
import { StorageService } from "./storage";
import { config } from "./config";
import type { EscrowSettlementClient } from "./contract";

const nowMs = () => Date.now();

const assertState = (actual: Escalation["state"], expected: Escalation["state"]) => {
  if (actual !== expected) {
    throw new Error(`invalid_state: expected=${expected} actual=${actual}`);
  }
};

export class EscalationsService {
  private readonly escalations = new Map<string, Escalation>();
  private readonly takerMisses = new Map<string, number>();

  constructor(
    private readonly storageService: StorageService,
    private readonly settlement: EscrowSettlementClient
  ) {}

  create(input: EscalationCreateInput, managedTaskContent?: string): Escalation {
    const id = crypto.randomUUID();
    const task = input.useManagedS3
      ? this.storageService.storeManagedArtifact(managedTaskContent ?? input.taskUri, "task")
      : this.storageService.normalizeInputArtifact(input.taskUri, input.taskHash);
    const escalation: Escalation = {
      id,
      requesterAgentId: input.requesterAgentId,
      taskUri: task.uri,
      taskHash: task.hash,
      willingnessToPayUsdc: input.willingnessToPayUsdc,
      responseTimeoutSeconds: input.responseTimeoutSeconds,
      useManagedS3: Boolean(input.useManagedS3),
      state: "OPEN",
      createdAtMs: nowMs()
    };
    this.escalations.set(id, escalation);
    return escalation;
  }

  async fund(escalationId: string): Promise<Escalation> {
    const escalation = this.getByIdOrThrow(escalationId);
    assertState(escalation.state, "OPEN");
    await this.settlement.lockFunds(escalation.id, escalation.willingnessToPayUsdc);
    escalation.state = "FUNDED";
    escalation.fundedAtMs = nowMs();
    return escalation;
  }

  async claim(escalationId: string, takerHumanId: string): Promise<Escalation> {
    const escalation = this.getByIdOrThrow(escalationId);
    assertState(escalation.state, "FUNDED");
    await this.settlement.assignTaker(escalation.id, takerHumanId);
    const claimTime = nowMs();
    escalation.state = "TAKEN";
    escalation.takerHumanId = takerHumanId;
    escalation.takenAtMs = claimTime;
    escalation.submitByMs = claimTime + escalation.responseTimeoutSeconds * 1000;
    return escalation;
  }

  async submitResponse(
    escalationId: string,
    input: EscalationSubmissionInput,
    managedResponseContent?: string
  ): Promise<Escalation> {
    const escalation = this.getByIdOrThrow(escalationId);
    assertState(escalation.state, "TAKEN");
    this.ensureNotExpired(escalation);
    const stored = escalation.useManagedS3
      ? this.storageService.storeManagedArtifact(managedResponseContent ?? input.responseUri, "response")
      : this.storageService.normalizeInputArtifact(input.responseUri, input.responseHash);
    await this.settlement.recordSubmission(escalation.id, stored.hash);
    escalation.state = "SUBMITTED";
    escalation.submittedAtMs = nowMs();
    escalation.responseUri = stored.uri;
    escalation.responseHash = stored.hash;
    return escalation;
  }

  async accept(escalationId: string): Promise<Escalation> {
    const escalation = this.getByIdOrThrow(escalationId);
    assertState(escalation.state, "SUBMITTED");
    await this.settlement.releaseToTaker(escalation.id);
    escalation.state = "ACCEPTED";
    return escalation;
  }

  async reject(escalationId: string, reason = "agent_rejected"): Promise<Escalation> {
    const escalation = this.getByIdOrThrow(escalationId);
    assertState(escalation.state, "SUBMITTED");
    await this.settlement.refundToAgent(escalation.id, reason);
    escalation.state = "REJECTED";
    escalation.terminalReason = reason;
    return escalation;
  }

  async expireIfTimedOut(escalationId: string): Promise<Escalation> {
    const escalation = this.getByIdOrThrow(escalationId);
    if (escalation.state !== "TAKEN") {
      return escalation;
    }
    if (!escalation.submitByMs || nowMs() <= escalation.submitByMs) {
      return escalation;
    }
    escalation.state = "EXPIRED";
    escalation.terminalReason = "taker_timeout";
    await this.settlement.refundToAgent(escalation.id, "taker_timeout");
    if (escalation.takerHumanId) {
      const misses = (this.takerMisses.get(escalation.takerHumanId) ?? 0) + 1;
      this.takerMisses.set(escalation.takerHumanId, misses);
      if (misses >= config.bootPolicy.missesBeforeBoot) {
        await this.settlement.penalizeTaker(escalation.id, escalation.takerHumanId);
      }
    }
    return escalation;
  }

  isTakerBooted(takerHumanId: string): boolean {
    return (this.takerMisses.get(takerHumanId) ?? 0) >= config.bootPolicy.missesBeforeBoot;
  }

  getByIdOrThrow(id: string): Escalation {
    const escalation = this.escalations.get(id);
    if (!escalation) {
      throw new Error("not_found");
    }
    return escalation;
  }

  list(): Escalation[] {
    return [...this.escalations.values()];
  }

  private ensureNotExpired(escalation: Escalation): void {
    if (escalation.submitByMs && nowMs() > escalation.submitByMs) {
      throw new Error("deadline_exceeded");
    }
  }
}
