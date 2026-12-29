import type { ChannelModel } from "amqplib";
import { recoveringError } from "./recovering-error.js";
import type {
  ActiveQueue,
  AnswerProperties,
  TopicConsumer,
  TopicConsumerInput,
} from "./types.js";

// Receives everything that was bound on one queue. `open` runs again after a
// recovery and restores the bindings.
const createTopicConsumer = ({
  exchange,
  name,
  report,
  onDelivery,
}: TopicConsumerInput): TopicConsumer => {
  const bindings = new Set<string>();
  let active: ActiveQueue | null = null;

  const open = async (model: ChannelModel) => {
    const channel = await model.createChannel();

    // Only a lost connection recovers, so a lost channel closes it too.
    const abandon = async () => {
      if (active?.channel === channel) {
        active = null;
      }

      try {
        await model.close();
      } catch {
        // Already closed.
      }
    };

    channel.on("error", ({ message }) => {
      report(`Gateway ${name} channel failed: ${message}`);
    });
    channel.on("close", () => void abandon());

    await channel.assertExchange(exchange, "topic", { durable: true });

    const { queue } = await channel.assertQueue("", {
      exclusive: true,
      autoDelete: true,
      durable: false,
    });

    for (const pattern of bindings) {
      await channel.bindQueue(queue, exchange, pattern);
    }

    await channel.consume(
      queue,
      (message) => {
        // `null` means the gateway cancelled the consumer.
        if (message === null) {
          report(`Gateway ${name} consumer was cancelled.`);
          void abandon();
          return;
        }

        const { content, fields } = message;
        const { correlationId } = message.properties as AnswerProperties;

        onDelivery({
          routingKey: fields.routingKey,
          content,
          correlationId,
        });
      },
      { noAck: true },
    );

    active = { channel, queue };
  };

  const bind = async (pattern: string) => {
    if (active === null) {
      throw recoveringError();
    }

    const { channel, queue } = active;

    await channel.bindQueue(queue, exchange, pattern);
    bindings.add(pattern);
  };

  return { open, bind };
};

export { createTopicConsumer };
