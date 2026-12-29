import { connect, type ConsumeMessage } from "amqplib";
import { addressOf } from "../address.js";
import { encode } from "../encode.js";
import {
  Response,
  type DeepPartial,
  type MessageFns,
} from "../protos/requests.js";
import { BROKER } from "./broker.js";
import type { PlayerInput, Received, TestPlayer } from "./types.js";

const LINKS = {
  "tss-requests-publish": "tss-requests-listen",
  "tss-api-publish": "tss-api-listen",
  "tss-events-publish": "tss-events-listen",
  "tss-response-publish": "tss-response-listen",
};

const startPlayer = async ({
  target,
  answer = () => null,
}: PlayerInput): Promise<TestPlayer> => {
  const connection = await connect({
    protocol: "amqp",
    hostname: BROKER.host,
    port: BROKER.port,
  });
  const channel = await connection.createConfirmChannel();
  const requests: Received[] = [];
  const queries: Received[] = [];
  const address = addressOf(target);

  for (const [publish, listen] of Object.entries(LINKS)) {
    await channel.assertExchange(publish, "topic", { durable: true });
    await channel.assertExchange(listen, "topic", { durable: true });
    await channel.bindExchange(listen, publish, "#");
  }

  const consume = async (
    exchange: string,
    onMessage: (message: ConsumeMessage) => void,
  ) => {
    const { queue } = await channel.assertQueue("", { exclusive: true });
    const scopes = [
      `tss.*.${target.locationUuid}.*.*`,
      `tss.*.${target.locationUuid}.${target.setupUuid}.*.*`,
      `tss.*.${address}.*.*`,
    ];

    for (const pattern of scopes) {
      await channel.bindQueue(queue, exchange, pattern);
    }

    await channel.consume(
      queue,
      (message) => {
        if (message !== null) {
          onMessage(message);
        }
      },
      { noAck: true },
    );
  };

  const receive = ({
    fields,
    content,
    properties,
  }: ConsumeMessage): Received => ({
    routingKey: fields.routingKey,
    content,
    properties,
  });

  await consume("tss-requests-listen", (message) => {
    requests.push(receive(message));
  });

  await consume("tss-api-listen", (message) => {
    const query = receive(message);
    const segments = query.routingKey.split(".");
    const name = segments.slice(-2);
    const response = answer(name.join("."), query.content);

    queries.push(query);

    if (response === null) {
      return;
    }

    const headers = query.properties.headers ?? {};

    channel.publish(
      "tss-response-publish",
      String(headers["tss-reply-to"]),
      Buffer.from(encode(Response, response)),
      { correlationId: String(query.properties.correlationId) },
    );
  });

  const report = async <T>(
    name: string,
    type: MessageFns<T>,
    fields: DeepPartial<T>,
  ) => {
    channel.publish(
      "tss-events-publish",
      `tss.play.${address}.${name}`,
      Buffer.from(encode(type, fields)),
    );
    await channel.waitForConfirms();
  };

  return { requests, queries, report, close: () => connection.close() };
};

export { startPlayer };
