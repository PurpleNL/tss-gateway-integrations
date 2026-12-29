import { afterEach, beforeEach, expect, test } from "bun:test";
import { newTarget, testOptions } from "../../testing/broker.js";
import { startProxy } from "../../testing/start-proxy.js";
import type { TcpProxy } from "../../testing/types.js";
import { waitUntil } from "../../testing/wait-until.js";
import type { GatewayClientOptions } from "../../types.js";
import { GatewayClient } from "../gateway-client.js";

let proxy: TcpProxy;
let client: GatewayClient;
let diagnostics: string[];

const createClient = (overrides: Partial<GatewayClientOptions> = {}) => {
  client = new GatewayClient(
    testOptions({
      host: "127.0.0.1",
      port: proxy.port,
      onDiagnosticMessage: (message) => diagnostics.push(message),
      ...overrides,
    }),
  );
};

const sawDiagnostic = (text: string) =>
  diagnostics.some((message) => message.includes(text));

beforeEach(async () => {
  diagnostics = [];
  proxy = await startProxy();
});

afterEach(async () => {
  await client.close();
  proxy.close();
});

test("connects once, however often it is asked to", async () => {
  createClient();

  await Promise.all([client.ensureConnection(), client.ensureConnection()]);
  await client.ensureConnection();

  expect(proxy.connections()).toBe(1);
});

test("fails on an unreachable gateway and connects on the next call", async () => {
  createClient();
  proxy.block();

  await expect(client.ensureConnection()).rejects.toThrow();

  proxy.unblock();
  await client.ensureConnection();

  expect(proxy.connections()).toBe(1);
});

test("fails on wrong credentials instead of retrying them", async () => {
  createClient({ password: "wrong" });

  await expect(client.ensureConnection()).rejects.toThrow("ACCESS_REFUSED");

  expect(proxy.connections()).toBe(1);
});

test("recovers a dropped connection without opening a second one", async () => {
  createClient();
  await client.ensureConnection();

  proxy.block();
  proxy.cut();
  await waitUntil("a retry failed", () => sawDiagnostic("recovery failed"));

  await client.ensureConnection();
  await expect(client.screen(newTarget())).rejects.toThrow("recovering");

  proxy.unblock();
  await waitUntil("it recovered", () => sawDiagnostic("recovered"));

  expect(proxy.connections()).toBe(2);
  expect(sawDiagnostic("connection lost")).toBe(true);
  await client.screen(newTarget());
});

test("stays closed", async () => {
  createClient();
  await client.ensureConnection();
  await client.close();

  await expect(client.ensureConnection()).rejects.toThrow("closed");
  await expect(client.screen(newTarget())).rejects.toThrow("closed");
  expect(diagnostics).toEqual([]);
});

test("closes a connection that was still being opened", async () => {
  createClient();

  const opening = client.ensureConnection();

  await client.close();
  await opening;

  await expect(client.ensureConnection()).rejects.toThrow("closed");
});

test("asks to connect first", async () => {
  createClient();

  await expect(client.screen(newTarget())).rejects.toThrow("not connected");
});

test("throws on a disabled sub-client and names the option", async () => {
  createClient({
    enableRequests: false,
    enableEvents: false,
    enableQueries: false,
  });
  await client.ensureConnection();

  const screen = await client.screen(newTarget());

  expect(() => screen.requests).toThrow("enableRequests");
  expect(() => screen.events).toThrow("enableEvents");
  expect(() => screen.queries).toThrow("enableQueries");
});

test("hands out the sub-clients that are enabled", async () => {
  createClient();
  await client.ensureConnection();

  const screen = await client.screen(newTarget());

  expect(screen.requests).toBeDefined();
  expect(screen.events).toBeDefined();
  expect(screen.queries).toBeDefined();
});
