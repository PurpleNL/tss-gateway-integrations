import { connect, type ChannelModel } from "amqplib";
import { afterEach, beforeEach, expect, test } from "bun:test";
import { startProxy } from "../../testing/start-proxy.js";
import type { TcpProxy } from "../../testing/types.js";
import { createWaits } from "../../waits/create-waits.js";
import type { Waits } from "../../waits/types.js";
import { createPublisher } from "../publisher.js";
import type { Publisher } from "../types.js";

let proxy: TcpProxy;
let model: ChannelModel;
let waits: Waits;
let publisher: Publisher;

const publishTo = (exchange: string) =>
  publisher.publish({
    exchange,
    routingKey: "tss.test",
    content: new Uint8Array(),
    expirationMs: 1000,
  });

beforeEach(async () => {
  proxy = await startProxy();
  model = await connect({
    protocol: "amqp",
    hostname: "127.0.0.1",
    port: proxy.port,
  });
  model.on("error", () => {});
  waits = createWaits();
  publisher = createPublisher(waits);
  publisher.open(model);
});

afterEach(async () => {
  waits.close();
  await Promise.allSettled([model.close()]);
  proxy.close();
});

test("fails with the reason of the gateway, and publishes again after", async () => {
  await publishTo("amq.topic");

  await expect(publishTo("no-such-exchange")).rejects.toThrow("NOT_FOUND");

  await publishTo("amq.topic");

  expect(proxy.connections()).toBe(1);
});

test("fails while the connection is down, and publishes again after", async () => {
  const closed = new Promise((resolve) => model.on("close", resolve));

  proxy.cut();
  await closed;

  await expect(publishTo("amq.topic")).rejects.toThrow("recovering");

  model = await connect({
    protocol: "amqp",
    hostname: "127.0.0.1",
    port: proxy.port,
  });
  publisher.open(model);

  await publishTo("amq.topic");
});

test("fails what was on its way when the connection drops", async () => {
  await publishTo("amq.topic");

  const started = Date.now();
  const publishing = publishTo("amq.topic");

  proxy.cut();

  await expect(publishing).rejects.toThrow("closed");
  expect(Date.now() - started).toBeLessThan(1000);
});
