import { EscalationsService } from "./escalations-service";
import { StorageService } from "./storage";
import { NoopEscrowSettlementClient } from "./contract";
import { requirePaymentOr402 } from "./x402";
import { config } from "./config";

const json = (status: number, value: unknown): Response =>
  new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" }
  });

const parseJson = async <T>(request: Request): Promise<T> => {
  return (await request.json()) as T;
};

export const service = new EscalationsService(
  new StorageService(),
  new NoopEscrowSettlementClient()
);

export const appFetch = async (request: Request): Promise<Response> => {
  const url = new URL(request.url);
  try {
    if (request.method === "GET" && url.pathname === "/health") {
      return json(200, { ok: true });
    }
    if (request.method === "GET" && url.pathname === "/escalations") {
      return json(200, { escalations: service.list() });
    }
    if (request.method === "POST" && url.pathname === "/escalations") {
      const body = await parseJson<{
        requesterAgentId: string;
        taskUri: string;
        taskHash?: string;
        willingnessToPayUsdc: number;
        responseTimeoutSeconds: number;
        useManagedS3?: boolean;
        managedTaskContent?: string;
      }>(request);
      const charge = config.fees.platformBaseFeeUsdc + (body.useManagedS3 ? config.fees.managedS3PremiumUsdc : 0);
      const payment = requirePaymentOr402(request, charge, "create_escalation");
      if (payment) {
        return payment;
      }
      const escalation = service.create(body, body.managedTaskContent);
      return json(201, escalation);
    }
    if (request.method === "POST" && url.pathname.match(/^\/escalations\/[^/]+\/fund$/)) {
      const id = url.pathname.split("/")[2];
      const payment = requirePaymentOr402(request, 0, "fund_escalation_authorize");
      if (payment) {
        return payment;
      }
      const escalation = await service.fund(id);
      return json(200, escalation);
    }
    if (request.method === "POST" && url.pathname.match(/^\/escalations\/[^/]+\/claim$/)) {
      const id = url.pathname.split("/")[2];
      const body = await parseJson<{ takerHumanId: string }>(request);
      if (service.isTakerBooted(body.takerHumanId)) {
        return json(403, { error: "taker_booted" });
      }
      const escalation = await service.claim(id, body.takerHumanId);
      return json(200, escalation);
    }
    if (request.method === "POST" && url.pathname.match(/^\/escalations\/[^/]+\/submit$/)) {
      const id = url.pathname.split("/")[2];
      const body = await parseJson<{
        responseUri: string;
        responseHash?: string;
        managedResponseContent?: string;
      }>(request);
      const escalation = await service.submitResponse(
        id,
        { responseUri: body.responseUri, responseHash: body.responseHash },
        body.managedResponseContent
      );
      return json(200, escalation);
    }
    if (request.method === "POST" && url.pathname.match(/^\/escalations\/[^/]+\/accept$/)) {
      const id = url.pathname.split("/")[2];
      const escalation = await service.accept(id);
      return json(200, escalation);
    }
    if (request.method === "POST" && url.pathname.match(/^\/escalations\/[^/]+\/reject$/)) {
      const id = url.pathname.split("/")[2];
      const body = await parseJson<{ reason?: string }>(request);
      const escalation = await service.reject(id, body.reason);
      return json(200, escalation);
    }
    if (request.method === "POST" && url.pathname.match(/^\/escalations\/[^/]+\/expire$/)) {
      const id = url.pathname.split("/")[2];
      const escalation = await service.expireIfTimedOut(id);
      return json(200, escalation);
    }
    return json(404, { error: "not_found" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown_error";
    const status = message === "not_found" ? 404 : 400;
    return json(status, { error: message });
  }
};
