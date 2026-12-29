import { addressOf } from "../address.js";
import type { Delivery } from "../connection/types.js";
import { Response } from "../protos/requests.js";
import type { ScreenTarget } from "../types.js";
import type { Wait } from "../waits/types.js";
import type { QueryCall, QueryHub, QueryHubInput } from "./types.js";

const QUERY_EXCHANGE = "tss-api-publish";
const REPLY_TO_HEADER = "tss-reply-to";

const createQueryHub = ({
  clientId,
  publish,
  report,
  waits,
}: QueryHubInput): QueryHub => {
  const pending = new Map<string, Wait<Response>>();
  // Keeps the answers apart from those of another client with the same id.
  const replyId = crypto.randomUUID();

  const replyTo = (target: ScreenTarget) =>
    `tss.response.${clientId}.${addressOf(target)}.${replyId}`;

  const receive = ({ content, correlationId = "" }: Delivery) => {
    const wait = pending.get(correlationId);

    if (!wait) {
      report("Received an answer that no query is waiting for.");
      return;
    }

    try {
      wait.resolve(Response.decode(content));
    } catch (error) {
      wait.reject(error);
    }
  };

  const call = async ({ target, name, content, timeoutMs }: QueryCall) => {
    const correlationId = crypto.randomUUID();

    const wait = waits.start<Response>(
      timeoutMs,
      `The player did not answer ${name} within ${timeoutMs} ms.`,
    );

    pending.set(correlationId, wait);

    const publishing = publish({
      exchange: QUERY_EXCHANGE,
      routingKey: `tss.${clientId}.${addressOf(target)}.${name}`,
      content,
      expirationMs: timeoutMs,
      correlationId,
      headers: { [REPLY_TO_HEADER]: replyTo(target) },
    });

    publishing.catch(wait.reject);

    try {
      return await wait.promise;
    } finally {
      pending.delete(correlationId);
    }
  };

  return { replyTo, receive, call };
};

export { createQueryHub };
