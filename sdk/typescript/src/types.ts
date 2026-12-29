type Report = (message: string) => void;

/** How to reach a gateway, and which parts of the SDK to use. */
type GatewayClientOptions = {
  /**
   * Host name or IP address of the gateway, without a protocol or port.
   *
   * @defaultValue `"localhost"`
   */
  host?: string;
  /**
   * AMQP port of the gateway. This is not the port of its HTTP API.
   *
   * @defaultValue `5672`, or `5671` with {@link GatewayClientOptions.tls}
   */
  port?: number;
  /** Gateway user, provided by TSC. */
  username: string;
  /** Password of the gateway user, provided by TSC. */
  password: string;
  /**
   * Names your application to the gateway, for example `"lobby-tablet"`. Letters,
   * digits and dashes only.
   */
  clientId: string;
  /**
   * Connects over TLS. The certificate of the gateway has to be trusted by the
   * runtime.
   *
   * @defaultValue `false`
   */
  tls?: boolean;
  /**
   * Set to `false` when you send no requests. `screen.requests` then throws
   * when accessed.
   *
   * @defaultValue `true`
   */
  enableRequests?: boolean;
  /**
   * Set to `false` when you do not need events, and the client does not listen for
   * them at all. `screen.events` then throws when accessed.
   *
   * @defaultValue `true`
   */
  enableEvents?: boolean;
  /**
   * Set to `false` when you run no queries. `screen.queries` then throws
   * when accessed.
   *
   * @defaultValue `true`
   */
  enableQueries?: boolean;
  /**
   * Receives readable messages about problems the client handles itself, such as the
   * connection dropping and recovering. Wire it to your logger. The texts are meant
   * for people and can change, so do not match on them.
   *
   * @defaultValue messages are dropped
   */
  onDiagnosticMessage?: Report;
};

type ResolvedOptions = Required<GatewayClientOptions>;

/** The address of one player: a screen of a setup at a location. */
type ScreenTarget = {
  /** Uuid of the location the player is at, provided by TSC. */
  locationUuid: string;
  /** Uuid of the setup the player belongs to, provided by TSC. */
  setupUuid: string;
  /** Number of the screen within its setup, a whole number from 0 up. */
  screenId: number;
};

/**
 * Which players a request reaches: one screen, every screen of the setup, or every
 * screen at the location.
 */
type RequestScope = "screen" | "setup" | "location";

export type {
  GatewayClientOptions,
  Report,
  RequestScope,
  ResolvedOptions,
  ScreenTarget,
};
