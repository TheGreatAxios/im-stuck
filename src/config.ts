export const config = {
  x402: {
    facilitatorUrl: process.env.X402_FACILITATOR_URL ?? "https://facilitator.kobaru.io",
    chain: process.env.X402_CHAIN ?? "skale-base",
    asset: process.env.X402_ASSET ?? "USDC"
  },
  fees: {
    platformBaseFeeUsdc: Number(process.env.PLATFORM_BASE_FEE_USDC ?? 2),
    managedS3PremiumUsdc: Number(process.env.MANAGED_S3_PREMIUM_USDC ?? 1)
  },
  managedS3: {
    bucket: process.env.MANAGED_S3_BUCKET ?? "agent-escalations"
  },
  bootPolicy: {
    missesBeforeBoot: 1
  }
};
