import type { RecoveringChannelModel } from "amqplib";
import { openConnection } from "../connection/open-connection.js";
import { createPublisher } from "../connection/publisher.js";
import { createTopicConsumer } from "../connection/topic-consumer.js";
import type { Publisher, TopicConsumer } from "../connection/types.js";
import { addressOf } from "../address.js";
import { createEventHub } from "../events/create-event-hub.js";
import type { EventHub } from "../events/types.js";
import type { InstanceHeartbeatEvent } from "../protos/events.js";
import { createQueries } from "../queries/create-queries.js";
import { createQueryHub } from "../queries/create-query-hub.js";
import type { QueryHub } from "../queries/types.js";
import { createRequests } from "../requests/create-requests.js";
import { createWaits } from "../waits/create-waits.js";
import type { Waits } from "../waits/types.js";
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
 * const started = screen.events.waitFor("story.started", { timeoutMs: 30_000 });
 *
 * await screen.requests.startStory("story uuid");
 * await started;
 *
 * await gateway.close();
 * ```
 */
class GatewayClient {
  private readonly options: ResolvedOptions;
  private readonly waits: Waits;
  private readonly publisher: Publisher;
  private readonly eventHub: EventHub;
  private readonly eventConsumer: TopicConsumer;
  private readonly queryHub: QueryHub;
  private readonly answerConsumer: TopicConsumer;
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

    const { clientId, onDiagnosticMessage: report } = this.options;

    this.waits = createWaits();
    this.publisher = createPublisher(this.waits);
    this.eventHub = createEventHub({ report, waits: this.waits });
    this.eventConsumer = createTopicConsumer({
      exchange: "tss-events-listen",
      name: "event",
      report,
      onDelivery: this.eventHub.receive,
    });
    this.queryHub = createQueryHub({
      clientId,
      publish: this.publisher.publish,
      report,
      waits: this.waits,
    });
    this.answerConsumer = createTopicConsumer({
      exchange: "tss-response-listen",
      name: "answer",
      report,
      onDelivery: this.queryHub.receive,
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
   * With events or queries enabled also while the connection is down: try again after
   * it recovered.
   */
  async screen(target: ScreenTarget): Promise<GatewayScreen> {
    validateTarget(target);

    this.requireConnection();

    const { clientId, enableRequests, enableEvents, enableQueries } =
      this.options;
    const address = addressOf(target);

    if (enableEvents) {
      await this.eventConsumer.bind(`tss.*.${address}.#`);
    }

    if (enableQueries) {
      await this.answerConsumer.bind(this.queryHub.replyTo(target));
    }

    const requests = createRequests({
      clientId,
      target,
      publish: this.publisher.publish,
    });
    const events = this.eventHub.forScreen(address);
    const queries = createQueries(target, this.queryHub.call);

    return {
      get requests() {
        requireEnabled(enableRequests, "requests", "enableRequests");
        return requests;
      },
      get events() {
        requireEnabled(enableEvents, "events", "enableEvents");
        return events;
      },
      get queries() {
        requireEnabled(enableQueries, "queries", "enableQueries");
        return queries;
      },
    };
  }

  /**
   * Calls a listener for the heartbeat of every player on the gateway that your user
   * may see, so you can find out which screens there are. A running player reports one
   * every second by default.
   *
   * @param listener - Receives the location, setup and screen of a player.
   * @returns Stops listening.
   * @throws When events are disabled, or the client is not connected yet, closed, or
   * recovering.
   *
   * @example
   * ```ts
   * const stop = await gateway.onHeartbeat(({ setupUuid, screenId }) => {
   *   console.log(`Screen ${screenId} of setup ${setupUuid} is running`);
   * });
   *
   * stop();
   * ```
   */
  async onHeartbeat(listener: (heartbeat: InstanceHeartbeatEvent) => void) {
    requireEnabled(this.options.enableEvents, "events", "enableEvents");
    this.requireConnection();

    await this.eventConsumer.bind("tss.*.*.*.*.instance.heartbeat");

    return this.eventHub.onAnyScreen("instance.heartbeat", listener);
  }

  /**
   * Closes the connection for every screen, and ends every wait and query that is still
   * running with an error. A closed client cannot be used again, create a new one
   * instead. Closing it twice is fine.
   */
  async close() {
    this.closed = true;
    this.waits.close();

    // An attempt in flight would otherwise connect after this returned.
    await Promise.allSettled([this.opening]);
    await this.connection?.close();
  }

  private requireConnection() {
    if (this.closed) {
      throw new Error("The client is closed.");
    }

    if (this.connection === null) {
      throw new Error(
        "The client is not connected. Call ensureConnection() or GatewayClient.connect() first.",
      );
    }
  }

  private async open() {
    try {
      this.connection = await openConnection(this.options, async (model) => {
        const { enableEvents, enableQueries } = this.options;

        this.publisher.open(model);

        if (enableEvents) {
          await this.eventConsumer.open(model);
        }

        if (enableQueries) {
          await this.answerConsumer.open(model);
        }
      });
    } finally {
      this.opening = null;
    }
  }
}

export { GatewayClient };
