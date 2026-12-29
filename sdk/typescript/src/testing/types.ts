import type { MessageProperties } from "amqplib";
import type { DeepPartial, MessageFns, Response } from "../protos/requests.js";
import type { ScreenTarget } from "../types.js";

type TcpProxy = {
  port: number;
  connections: () => number;
  cut: () => void;
  block: () => void;
  unblock: () => void;
  close: () => void;
};

type Received = {
  routingKey: string;
  content: Uint8Array;
  properties: MessageProperties;
};

type PlayerInput = {
  target: ScreenTarget;
  answer?: (name: string, content: Uint8Array) => DeepPartial<Response> | null;
};

type TestPlayer = {
  requests: Received[];
  queries: Received[];
  report: <T>(
    name: string,
    type: MessageFns<T>,
    fields: DeepPartial<T>,
  ) => Promise<void>;
  close: () => Promise<void>;
};

export type { PlayerInput, Received, TcpProxy, TestPlayer };
