import type { ChannelModel } from "amqplib";
import type { Waits } from "../waits/types.js";
import { recoveringError } from "./recovering-error.js";
import type { Publication, Publisher, PublishChannel } from "./types.js";

const CONTENT_TYPE = "application/x-protobuf";
const ACCEPT_TIMEOUT_MS = 5000;

// A refused message closes the channel, so the next one opens a new channel.
const createPublisher = (waits: Waits): Publisher => {
  let model: ChannelModel | null = null;
  let current: Promise<PublishChannel> | null = null;

  const open = (newModel: ChannelModel) => {
    model = newModel;
    current = null;

    newModel.on("close", () => {
      if (model === newModel) {
        model = null;
        current = null;
      }
    });
  };

  const createChannel = async () => {
    if (model === null) {
      throw recoveringError();
    }

    const channel = await model.createConfirmChannel();
    const created: PublishChannel = { channel, refusal: null };

    channel.on("error", (error: Error) => {
      created.refusal = error;
    });

    return created;
  };

  const openChannel = () => {
    const opening = createChannel();

    const forget = () => {
      if (current === opening) {
        current = null;
      }
    };

    opening.then(({ channel }) => channel.on("close", forget), forget);

    return opening;
  };

  const send = async ({
    exchange,
    routingKey,
    content,
    expirationMs,
    correlationId,
    headers,
  }: Publication) => {
    current ??= openChannel();

    const target = await current;

    await new Promise<void>((resolve, reject) => {
      target.channel.publish(
        exchange,
        routingKey,
        Buffer.from(content),
        {
          contentType: CONTENT_TYPE,
          expiration: expirationMs,
          correlationId,
          headers,
        },
        (error: Error | null) => {
          if (error) {
            reject(target.refusal ?? error);
          } else {
            resolve();
          }
        },
      );
    });
  };

  const publish = async (publication: Publication) => {
    const wait = waits.start<void>(
      ACCEPT_TIMEOUT_MS,
      `The gateway did not accept ${publication.routingKey} within ${ACCEPT_TIMEOUT_MS} ms.`,
    );

    send(publication).then(wait.resolve, wait.reject);

    await wait.promise;
  };

  return { open, publish };
};

export { createPublisher };
