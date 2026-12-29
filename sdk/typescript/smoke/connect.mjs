// Checks that the built package loads and connects.
import { createRequire } from "node:module";
import { GatewayClient } from "@purplenl/tss-gateway-sdk";

const require = createRequire(import.meta.url);
const required = require("@purplenl/tss-gateway-sdk");

if (typeof required.GatewayClient !== "function") {
  throw new Error("The package does not load with require().");
}

const { TEST_AMQP_HOST, TEST_AMQP_PORT } = process.env;

const client = await GatewayClient.connect({
  host: TEST_AMQP_HOST ?? "127.0.0.1",
  port: Number(TEST_AMQP_PORT ?? 5672),
  username: "guest",
  password: "guest",
  clientId: "sdk-smoke",
  onDiagnosticMessage: console.log,
});

await client.screen({
  locationUuid: crypto.randomUUID(),
  setupUuid: crypto.randomUUID(),
  screenId: 0,
});
await client.close();

const { bun, deno, node } = process.versions;

console.log(`Connected. Node ${node}, Bun ${bun}, Deno ${deno}.`);
