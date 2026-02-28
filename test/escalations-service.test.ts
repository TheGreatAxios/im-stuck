import { describe, expect, test } from "bun:test";
import { EscalationsService } from "../src/escalations-service";
import { StorageService } from "../src/storage";
import { NoopEscrowSettlementClient } from "../src/contract";

describe("EscalationsService", () => {
  test("full happy path transitions to ACCEPTED", async () => {
    const service = new EscalationsService(new StorageService(), new NoopEscrowSettlementClient());
    const created = service.create({
      requesterAgentId: "agent-1",
      taskUri: "ipfs://task-abc",
      willingnessToPayUsdc: 5,
      responseTimeoutSeconds: 60
    });
    expect(created.state).toBe("OPEN");
    const funded = await service.fund(created.id);
    expect(funded.state).toBe("FUNDED");
    const taken = await service.claim(created.id, "human-1");
    expect(taken.state).toBe("TAKEN");
    const submitted = await service.submitResponse(created.id, {
      responseUri: "ipfs://response-abc"
    });
    expect(submitted.state).toBe("SUBMITTED");
    const accepted = await service.accept(created.id);
    expect(accepted.state).toBe("ACCEPTED");
  });

  test("timeout path expires and boots taker", async () => {
    const service = new EscalationsService(new StorageService(), new NoopEscrowSettlementClient());
    const created = service.create({
      requesterAgentId: "agent-2",
      taskUri: "ipfs://task-def",
      willingnessToPayUsdc: 7,
      responseTimeoutSeconds: 1
    });
    await service.fund(created.id);
    await service.claim(created.id, "human-2");
    const escalation = service.getByIdOrThrow(created.id);
    escalation.submitByMs = Date.now() - 1;
    const expired = await service.expireIfTimedOut(created.id);
    expect(expired.state).toBe("EXPIRED");
    expect(service.isTakerBooted("human-2")).toBe(true);
  });
});
