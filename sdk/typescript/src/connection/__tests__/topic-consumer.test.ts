import {
  connect,
  type Channel,
  type ChannelModel,
  type RecoveringChannelModel,
} from "amqplib";
import { afterEach, beforeEach, expect, test } from "bun:test";
import { addressOf } from "../../address.js";
import { resolveOptions } from "../../client/validate.js";
import { StoryEvent } from "../../protos/events.js";
import { BROKER, newTarget, testOptions } from "../../testing/broker.js";
import { startProxy } from "../../testing/start-proxy.js";
import type { TcpProxy } from "../../testing/types.js";
import { waitUntil } from "../../testing/wait-until.js";
import type { ScreenTarget } from "../../types.js";
import { openConnection } from "../open-connection.js";
import { createTopicConsumer } from "../topic-consumer.js";
import type { Delivery, TopicConsumer } from "../types.js";

const EVENT_EXCHANGE = "tss-events-listen";

let proxy: TcpProxy;
let player: ChannelModel;
let connection: RecoveringChannelModel;
let consumer: TopicConsumer;
let eventChannel: Channel;
let deliveries: Delivery[];
let reports: string[];

const publish = async (target: ScreenTarget, action: string, uuid = "") => {
  const { locationUuid, setupUuid, screenId } = target;
  const channel = await player.createConfirmChannel();
  const event = StoryEvent.fromPartial({ uuid });
  const writer = StoryEvent.encode(event);

  channel.publish(
    EVENT_EXCHANGE,
    `tss.play.${locationUuid}.${setupUuid}.${screenId}.story.${action}`,
    Buffer.from(writer.finish()),
  );
  await channel.waitForConfirms();
  await channel.close();
};

const patternFor = (target: ScreenTarget) => `tss.*.${addressOf(target)}.#`;

const receivedActions = () =>
  deliveries.map(({ routingKey }) => {
    const segments = routingKey.split(".");

    return segments.at(-1);
  });

const recoveries = () => {
  const recovered = reports.filter((message) => message.includes("recovered"));

  return recovered.length;
};

beforeEach(async () => {
  deliveries = [];
  reports = [];
  proxy = await startProxy();
  player = await connect({
    protocol: "amqp",
    hostname: BROKER.host,
    port: BROKER.port,
  });

  consumer = createTopicConsumer({
    exchange: EVENT_EXCHANGE,
    name: "event",
    report: (message) => reports.push(message),
    onDelivery: (delivery) => deliveries.push(delivery),
  });

  const options = resolveOptions(
    testOptions({
      host: "127.0.0.1",
      port: proxy.port,
      onDiagnosticMessage: (message) => reports.push(message),
    }),
  );

  connection = await openConnection(options, async (model) => {
    const createChannel = model.createChannel.bind(model);

    model.createChannel = async () => {
      eventChannel = await createChannel();

      return eventChannel;
    };

    await consumer.open(model);
  });
});

afterEach(async () => {
  await connection.close();
  await player.close();
  proxy.close();
});

test("receives the events of the bound screens only", async () => {
  const first = newTarget();
  const second = { ...first, screenId: 1 };
  const other = { ...first, screenId: 2 };

  await consumer.bind(patternFor(first));
  await consumer.bind(patternFor(second));

  await publish(other, "other");
  await publish(first, "first", "story-uuid");
  await publish(second, "second");
  await waitUntil("both arrived", () => deliveries.length === 2);

  expect(receivedActions()).toEqual(["first", "second"]);

  const [delivery] = deliveries;
  const event = StoryEvent.decode(delivery?.content ?? new Uint8Array());

  expect(event.uuid).toBe("story-uuid");
});

test("receives each event once after recovering, for every screen", async () => {
  const first = newTarget();
  const second = newTarget(3);

  await consumer.bind(patternFor(first));
  await consumer.bind(patternFor(second));

  for (const drop of [1, 2]) {
    proxy.cut();
    await waitUntil(`drop ${drop} recovered`, () => recoveries() === drop);
  }

  await publish(first, "first");
  await publish(second, "second");
  await publish(first, "last");
  await waitUntil("the last arrived", () => {
    const actions = receivedActions();

    return actions.includes("last");
  });

  expect(receivedActions()).toEqual(["first", "second", "last"]);
});

// An empty queue name stands for the last queue declared on the channel.
test.each([
  {
    what: "its channel goes down",
    report: "channel failed",
    // Binding to a missing exchange closes the channel, not the connection.
    breakIt: () => eventChannel.bindQueue("", "no-such-exchange", "#"),
  },
  {
    what: "its queue is deleted",
    report: "consumer was cancelled",
    breakIt: () => eventChannel.deleteQueue(""),
  },
])("recovers when only $what", async ({ report, breakIt }) => {
  const target = newTarget();

  await consumer.bind(patternFor(target));
  await Promise.allSettled([breakIt()]);
  await waitUntil("it recovered", () => recoveries() === 1);

  await publish(target, "after");
  await waitUntil("the event arrived", () => deliveries.length === 1);

  expect(proxy.connections()).toBe(2);
  expect(reports.some((message) => message.includes(report))).toBe(true);
});
