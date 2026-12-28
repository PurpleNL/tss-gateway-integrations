type GatewayRequests = Record<string, never>;

type GatewayEvents = Record<string, never>;

type GatewayQueries = Record<string, never>;

/**
 * Everything you can do with one player. Get one from `GatewayClient.screen`.
 *
 * In development: the three parts are still empty.
 */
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

export type { GatewayEvents, GatewayQueries, GatewayRequests, GatewayScreen };
