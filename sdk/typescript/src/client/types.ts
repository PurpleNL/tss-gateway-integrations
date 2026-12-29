import type { GatewayEvents } from "../events/types.js";
import type { GatewayQueries } from "../queries/types.js";
import type { GatewayRequests } from "../requests/types.js";

/** Everything you can do with one player. Get one from `GatewayClient.screen`. */
type GatewayScreen = {
  /**
   * Tells the player to do something, such as starting a story.
   *
   * @throws When `enableRequests` is `false`.
   */
  readonly requests: GatewayRequests;
  /**
   * What the player reports by itself, such as a story having started.
   *
   * @throws When `enableEvents` is `false`.
   */
  readonly events: GatewayEvents;
  /**
   * Asks the player for something and gives back its answer, such as the available
   * stories.
   *
   * @throws When `enableQueries` is `false`.
   */
  readonly queries: GatewayQueries;
};

export type { GatewayScreen };
