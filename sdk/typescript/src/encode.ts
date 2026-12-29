import type { DeepPartial, MessageFns } from "./protos/requests.js";

const encode = <T>(type: MessageFns<T>, fields: DeepPartial<T>) => {
  const message = type.fromPartial(fields);
  const writer = type.encode(message);

  return writer.finish();
};

export { encode };
