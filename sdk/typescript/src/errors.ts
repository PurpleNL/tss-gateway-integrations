/** The player answered a query with an error. */
class GatewayError extends Error {
  /** The error code the player gave. */
  readonly code: number;

  constructor(code: number, message: string) {
    super(message);
    this.name = "GatewayError";
    this.code = code;
  }
}

/** Something did not happen in time: an event, an answer, or the gateway accepting a message. */
class GatewayTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GatewayTimeoutError";
  }
}

export { GatewayError, GatewayTimeoutError };
