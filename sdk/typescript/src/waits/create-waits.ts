import { GatewayTimeoutError } from "../errors.js";
import type { Wait, Waits } from "./types.js";

const closedError = () => new Error("The client is closed.");

const createWaits = (): Waits => {
  const running = new Set<(error: unknown) => void>();
  let closed = false;

  const start = <T>(timeoutMs: number, timeoutMessage: string): Wait<T> => {
    const { promise, resolve, reject } = Promise.withResolvers<T>();

    const timer = setTimeout(() => {
      fail(new GatewayTimeoutError(timeoutMessage));
    }, timeoutMs);

    const end = () => {
      clearTimeout(timer);
      running.delete(fail);
    };

    const fail = (error: unknown) => {
      end();
      reject(error);
    };

    running.add(fail);

    if (closed) {
      fail(closedError());
    }

    return {
      promise,
      resolve: (value) => {
        end();
        resolve(value);
      },
      reject: fail,
    };
  };

  const close = () => {
    closed = true;

    for (const fail of running) {
      fail(closedError());
    }
  };

  return { start, close };
};

export { createWaits };
