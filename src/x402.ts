import { config } from "./config";
import type { X402RequiredPayload } from "./types";

const SIGNATURE_HEADER = "payment-signature";

export const hasPaymentSignature = (request: Request): boolean => {
  const signature = request.headers.get(SIGNATURE_HEADER);
  return typeof signature === "string" && signature.length > 0;
};

export const paymentRequiredResponse = (payload: X402RequiredPayload): Response => {
  return new Response(JSON.stringify({ error: "payment_required", payment: payload }), {
    status: 402,
    headers: {
      "content-type": "application/json",
      "payment-required": JSON.stringify(payload)
    }
  });
};

export const requirePaymentOr402 = (
  request: Request,
  amountUsdc: number,
  reason: string
): Response | null => {
  if (hasPaymentSignature(request)) {
    return null;
  }
  const payload: X402RequiredPayload = {
    version: "x402-v2",
    facilitatorUrl: config.x402.facilitatorUrl,
    chain: config.x402.chain,
    asset: config.x402.asset,
    amountUsdc,
    reason
  };
  return paymentRequiredResponse(payload);
};
