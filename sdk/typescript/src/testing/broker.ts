import type { GatewayClientOptions, ScreenTarget } from "../types.js";

const { TEST_AMQP_HOST, TEST_AMQP_PORT } = process.env;

const BROKER = {
  host: TEST_AMQP_HOST ?? "127.0.0.1",
  port: Number(TEST_AMQP_PORT ?? 5672),
};

const CREDENTIALS = { username: "guest", password: "guest" };

const testOptions = (
  overrides: Partial<GatewayClientOptions> = {},
): GatewayClientOptions => ({
  ...BROKER,
  ...CREDENTIALS,
  clientId: "sdk-test",
  ...overrides,
});

const newTarget = (screenId = 0): ScreenTarget => ({
  locationUuid: crypto.randomUUID(),
  setupUuid: crypto.randomUUID(),
  screenId,
});

export { BROKER, newTarget, testOptions };
