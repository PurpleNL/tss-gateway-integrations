import type { ChannelModel } from "amqplib";

type Setup = (model: ChannelModel) => Promise<void>;

export type { Setup };
