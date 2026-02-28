# Human Escalation (x402 + Escrow)
Minimal implementation of a human escalation API for agents:
- x402-gated endpoints for funding and premium managed storage
- lifecycle: `OPEN -> FUNDED -> TAKEN -> SUBMITTED -> ACCEPTED|REJECTED|EXPIRED`
- taker timeout enforcement and boot policy
- Solidity escrow contract (simple) and TypeScript contract client interface

## Run
1. `bun install`
2. `bun run dev`

## Verify
- Tests: `bun test`
- Typecheck: `bun run typecheck`

## Key configuration
Environment variables:
- `X402_FACILITATOR_URL` (default: `https://facilitator.kobaru.io`)
- `X402_CHAIN` (default: `skale-base`)
- `X402_ASSET` (default: `USDC`)
- `MANAGED_S3_BUCKET` (default: `agent-escalations`)
- `PLATFORM_BASE_FEE_USDC` (default: `2`)
- `MANAGED_S3_PREMIUM_USDC` (default: `1`)
