import type { Delivery } from "../connection/types.js";
import { EVENT_TYPES } from "./event-types.js";
import type {
  EventHub,
  EventHubInput,
  GatewayEventMap,
  GatewayEventName,
  GatewayEvents,
  Handler,
  Subscription,
  WaitForOptions,
} from "./types.js";

const EVENT_TIMEOUT_MS = 5000;
const ANY_SCREEN = "*";

const createEventHub = ({ report, waits }: EventHubInput): EventHub => {
  const handlers = new Map<string, Set<Handler>>();

  const receive = ({ routingKey, content }: Delivery) => {
    const [, , location, setup, screen, topic, action] = routingKey.split(".");
    const name = `${topic}.${action}`;
    const addresses = [`${location}.${setup}.${screen}`, ANY_SCREEN];

    for (const address of addresses) {
      for (const handle of handlers.get(`${address}.${name}`) ?? []) {
        handle(content);
      }
    }
  };

  const subscribe = <Name extends GatewayEventName>({
    name,
    address,
    listener,
  }: Subscription<Name>) => {
    const key = `${address}.${name}`;
    const type = EVENT_TYPES[name];
    const siblings = handlers.get(key) ?? new Set<Handler>();

    const handle = (content: Uint8Array) => {
      let event: GatewayEventMap[Name];

      try {
        event = type.decode(content);
      } catch (error) {
        report(`Received an unreadable ${name} event: ${String(error)}`);
        return;
      }

      listener(event);
    };

    siblings.add(handle);
    handlers.set(key, siblings);

    return () => {
      siblings.delete(handle);
    };
  };

  // An error thrown by a listener would otherwise take the connection down.
  const listen = <Name extends GatewayEventName>({
    listener,
    ...subscription
  }: Subscription<Name>) =>
    subscribe<Name>({
      ...subscription,
      listener: (event) => queueMicrotask(() => listener(event)),
    });

  const forScreen = (address: string): GatewayEvents => ({
    on: (name, listener) => listen({ name, address, listener }),

    waitFor: <Name extends GatewayEventName>(
      name: Name,
      {
        where = () => true,
        timeoutMs = EVENT_TIMEOUT_MS,
      }: WaitForOptions<GatewayEventMap[Name]> = {},
    ) => {
      const { promise, resolve, reject } = waits.start<GatewayEventMap[Name]>(
        timeoutMs,
        `No ${name} event arrived within ${timeoutMs} ms.`,
      );

      const stop = subscribe({
        name,
        address,
        listener: (event) => {
          try {
            if (where(event)) {
              resolve(event);
            }
          } catch (error) {
            reject(error);
          }
        },
      });

      // Also keeps a wait nobody got to await yet from ending the process.
      promise.then(stop, stop);

      return promise;
    },
  });

  return {
    receive,
    onAnyScreen: (name, listener) =>
      listen({ name, address: ANY_SCREEN, listener }),
    forScreen,
  };
};

export { createEventHub };
