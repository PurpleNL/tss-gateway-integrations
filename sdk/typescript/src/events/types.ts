import type { Channel, ChannelModel } from "amqplib";
import type { Report, ScreenTarget } from "../types.js";

type Delivery = {
  routingKey: string;
  content: Uint8Array;
};

type ActiveQueue = {
  channel: Channel;
  queue: string;
};

type EventConsumerInput = {
  report: Report;
  onDelivery: (delivery: Delivery) => void;
};

type EventConsumer = {
  open: (model: ChannelModel) => Promise<void>;
  bindScreen: (target: ScreenTarget) => Promise<void>;
};

export type { ActiveQueue, Delivery, EventConsumer, EventConsumerInput };
