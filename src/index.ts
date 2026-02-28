import { appFetch } from "./http";

const port = Number(process.env.PORT ?? 3000);

Bun.serve({
  port,
  fetch: appFetch
});

console.log(`human-escalation API listening on :${port}`);
