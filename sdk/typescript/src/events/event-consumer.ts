import type { ChannelModel } from "amqplib";
import type { ScreenTarget } from "../types.js";
import type {
  ActiveQueue,
  EventConsumer,
  EventConsumerInput,
} from "./types.js";

const EVENT_EXCHANGE = "tss-events-listen";

const bindingFor = ({ locationUuid, setupUuid, screenId }: ScreenTarget) =>
  `tss.*.${locationUuid}.${setupUuid}.${screenId}.#`;

// Receives the events of all screens on one queue. `open` runs again after a
// recovery and restores the bindings.
const createEventConsumer = ({
  report,
  onDelivery,
}: EventConsumerInput): EventConsumer => {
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
      report(`Gateway event channel failed: ${message}`);
    });
    channel.on("close", () => void abandon());

    await channel.assertExchange(EVENT_EXCHANGE, "topic", { durable: true });

    const { queue } = await channel.assertQueue("", {
      exclusive: true,
      autoDelete: true,
      durable: false,
    });

    for (const binding of bindings) {
      await channel.bindQueue(queue, EVENT_EXCHANGE, binding);
    }

    await channel.consume(
      queue,
      (message) => {
        // `null` means the gateway cancelled the consumer.
        if (message === null) {
          report("Gateway event consumer was cancelled.");
          void abandon();
          return;
        }

        const { content, fields } = message;

        onDelivery({ routingKey: fields.routingKey, content });
      },
      { noAck: true },
    );

    active = { channel, queue };
  };

  const bindScreen = async (target: ScreenTarget) => {
    const binding = bindingFor(target);

    if (active === null) {
      throw new Error(
        "The gateway connection is down and recovering. Try again once it is back.",
      );
    }

    const { channel, queue } = active;

    await channel.bindQueue(queue, EVENT_EXCHANGE, binding);
    bindings.add(binding);
  };

  return { open, bindScreen };
};

export { createEventConsumer };
