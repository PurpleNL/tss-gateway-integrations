import type { Channel, ChannelModel, ConfirmChannel } from "amqplib";
import type { Report } from "../types.js";

type Setup = (model: ChannelModel) => Promise<void>;

type ActiveQueue = {
  channel: Channel;
  queue: string;
};

type Delivery = {
  routingKey: string;
  content: Uint8Array;
  correlationId?: string;
};

type AnswerProperties = {
  correlationId?: string;
};

type TopicConsumerInput = {
  exchange: string;
  name: string;
  report: Report;
  onDelivery: (delivery: Delivery) => void;
};

type TopicConsumer = {
  open: (model: ChannelModel) => Promise<void>;
  bind: (pattern: string) => Promise<void>;
};

type Publication = {
  exchange: string;
  routingKey: string;
  content: Uint8Array;
  expirationMs: number;
  correlationId?: string;
  headers?: Record<string, string>;
};

type PublishChannel = {
  channel: ConfirmChannel;
  refusal: Error | null;
};

type Publisher = {
  open: (model: ChannelModel) => void;
  publish: (publication: Publication) => Promise<void>;
};

export type {
  ActiveQueue,
  AnswerProperties,
  Delivery,
  Publication,
  Publisher,
  PublishChannel,
  Setup,
  TopicConsumer,
  TopicConsumerInput,
};
