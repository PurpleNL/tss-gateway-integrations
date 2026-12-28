import type { RecoveringChannelModel } from "amqplib";
import { openConnection } from "../connection/open-connection.js";
import { createEventConsumer } from "../events/event-consumer.js";
import type { EventConsumer } from "../events/types.js";
import type {
  GatewayClientOptions,
  ResolvedOptions,
  ScreenTarget,
} from "../types.js";
import type { GatewayScreen } from "./types.js";
import { resolveOptions, validateTarget } from "./validate.js";

const requireEnabled = (enabled: boolean, name: string, option: string) => {
  if (!enabled) {
    throw new Error(
      `The ${name} sub-client is disabled. Set ${option} to use it.`,
    );
  }
};

/**
 * One connection to a TSS gateway, shared by every screen you talk to. Create one
 * client, keep it for as long as your application runs, and close it at the end.
 *
 * Once connected, a dropped connection recovers itself, for every screen you asked
 * for. Events published while it was down are not received.
 *
 * @example
 * ```ts
 * const gateway = await GatewayClient.connect({
 *   host: "gateway host",
 *   username: "username",
 *   password: "password",
 *   clientId: "my-app",
 * });
 *
 * const screen = await gateway.screen({
 *   locationUuid: "location uuid",
 *   setupUuid: "setup uuid",
 *   screenId: 0,
 * });
 *
 * await gateway.close();
 * ```
 */
class GatewayClient {
  private readonly options: ResolvedOptions;
  private readonly events: EventConsumer;
  private connection: RecoveringChannelModel | null = null;
  private opening: Promise<void> | null = null;
  private closed = false;

  /**
   * Creates a client without connecting it. Call
   * {@link GatewayClient.ensureConnection} before anything else, or use
   * {@link GatewayClient.connect} to do both at once.
   *
   * @param options - How to reach the gateway.
   * @throws When a required option is missing or `clientId` has other characters than
   * letters, digits and dashes.
   */
  constructor(options: GatewayClientOptions) {
    this.options = resolveOptions(options);
    this.events = createEventConsumer({
      report: this.options.onDiagnostic,
      onDelivery: () => {},
    });
  }

  /**
   * Creates a client and connects it.
   *
   * @param options - How to reach the gateway.
   * @returns The connected client.
   * @throws When an option is invalid, or the gateway cannot be reached or refuses the
   * login. A failed first connection is not retried, only one that was up before.
   */
  static async connect(options: GatewayClientOptions) {
    const client = new GatewayClient(options);

    await client.ensureConnection();

    return client;
  }

  /**
   * Connects on the first call and does nothing after that, so it is safe to call
   * often. Concurrent calls share one attempt. After a failed attempt, the next call
   * tries again.
   *
   * It does not tell you whether the connection is up right now: during an outage it
   * returns right away, while the client recovers in the background.
   *
   * @throws When the gateway cannot be reached or refuses the login, or the client is
   * closed.
   *
   * @example Keep trying until the gateway is there
   * ```ts
   * import { setTimeout as sleep } from "node:timers/promises";
   *
   * const gateway = new GatewayClient(options);
   * let connected = false;
   *
   * while (!connected) {
   *   try {
   *     await gateway.ensureConnection();
   *     connected = true;
   *   } catch (error) {
   *     console.error("Gateway not reachable, trying again.", error);
   *     await sleep(5000);
   *   }
   * }
   * ```
   */
  async ensureConnection() {
    if (this.closed) {
      throw new Error("The client is closed.");
    }

    if (this.connection !== null) {
      return;
    }

    this.opening ??= this.open();

    await this.opening;
  }

  /**
   * Addresses one player. With events enabled, this also starts listening to its
   * events. Asking for the same screen again is fine.
   *
   * It does not check that the player exists or is running.
   *
   * @param target - The player to address.
   * @returns The requests, events and queries of that player.
   * @throws When the target is invalid, or the client is not connected yet or closed.
   * With events enabled also while the connection is down: try again after it
   * recovered.
   */
  async screen(target: ScreenTarget): Promise<GatewayScreen> {
    validateTarget(target);

    if (this.closed) {
      throw new Error("The client is closed.");
    }

    if (this.connection === null) {
      throw new Error(
        "The client is not connected. Call ensureConnection() or GatewayClient.connect() first.",
      );
    }

    const { enableRequests, enableEvents, enableQueries } = this.options;

    if (enableEvents) {
      await this.events.bindScreen(target);
    }

    return {
      get requests() {
        requireEnabled(enableRequests, "requests", "enableRequests");
        return {};
      },
      get events() {
        requireEnabled(enableEvents, "events", "enableEvents");
        return {};
      },
      get queries() {
        requireEnabled(enableQueries, "queries", "enableQueries");
        return {};
      },
    };
  }

  /**
   * Closes the connection for every screen. A closed client cannot be used again,
   * create a new one instead. Closing it twice is fine.
   */
  async close() {
    this.closed = true;

    // An attempt in flight would otherwise connect after this returned.
    await Promise.allSettled([this.opening]);
    await this.connection?.close();
  }

  private async open() {
    try {
      this.connection = await openConnection(this.options, async (model) => {
        if (this.options.enableEvents) {
          await this.events.open(model);
        }
      });
    } finally {
      this.opening = null;
    }
  }
}

export { GatewayClient };
