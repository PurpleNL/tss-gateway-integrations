import type { Delivery, Publisher } from "../connection/types.js";
import type {
  AvailableScenesResponse,
  AvailableStoriesRequest,
  AvailableStoriesResponse,
  AvailableStory,
  CorruptedAssetsResponse,
  CurrentStateResponse,
  InstanceInfo,
  Response,
  StoryDataResponse,
  StoryStatusResponse,
  UrlAssetStreamAnswer,
  UrlAssetStreamOfferRequest,
} from "../protos/requests.js";
import type { Report, ScreenTarget } from "../types.js";
import type { Waits } from "../waits/types.js";

/** Options every query takes. */
type QueryOptions = {
  /**
   * How long to wait for the answer, in milliseconds.
   *
   * @defaultValue `15000`
   */
  timeoutMs?: number;
};

/**
 * Which stories to get. `limit` is the most you get back. `search` looks in the name,
 * description and author, and gives every story when left out.
 */
type AvailableStoriesFilter = Pick<AvailableStoriesRequest, "limit"> &
  Partial<Omit<AvailableStoriesRequest, "limit">>;

/**
 * Asks one player for something. Queries are for moments you need the state, such as
 * when your application starts. Use `GatewayEvents.on` to follow changes.
 *
 * Every query throws a `GatewayError` when the player answers with an error, and a
 * `GatewayTimeoutError` when there is no answer in time, for example because the
 * player is not running. It also throws when the connection is down or the client is
 * closed.
 */
type GatewayQueries = {
  /** The running story and the playback state of the player. */
  getStoryStatus: (options?: QueryOptions) => Promise<StoryStatusResponse>;
  /** The stories on the player. */
  getAvailableStories: (
    filter: AvailableStoriesFilter,
    options?: QueryOptions,
  ) => Promise<AvailableStoriesResponse>;
  /** One story on the player. */
  getAvailableStory: (
    storyUuid: string,
    options?: QueryOptions,
  ) => Promise<AvailableStory>;
  /** The scenes of the running story. */
  getAvailableScenes: (
    options?: QueryOptions,
  ) => Promise<AvailableScenesResponse>;
  /** The assets of the running story that failed to load, for each scene. */
  getCorruptedAssets: (
    options?: QueryOptions,
  ) => Promise<CorruptedAssetsResponse>;
  /** Everything in a version of a story: its scenes, assets and triggers. */
  getStoryData: (
    storyUuid: string,
    version: number,
    options?: QueryOptions,
  ) => Promise<StoryDataResponse>;
  /** The active scene and the state of its assets. */
  getSceneStatus: (options?: QueryOptions) => Promise<CurrentStateResponse>;
  /** The names, ids and resolution of the screen. */
  getInstanceInfo: (options?: QueryOptions) => Promise<InstanceInfo>;
  /**
   * Starts a WebRTC stream of a url asset, sent straight from the player to the viewer.
   * Finish ICE gathering before you send the offer. The answer has the `sessionId` that
   * `GatewayRequests.resizeUrlAssetStream` and
   * `GatewayRequests.stopUrlAssetStream` take.
   *
   * @throws `GatewayError` with code 716 when the player already streams to its maximum
   * number of viewers.
   */
  offerUrlAssetStream: (
    offer: UrlAssetStreamOfferRequest,
    options?: QueryOptions,
  ) => Promise<UrlAssetStreamAnswer>;
};

type QueryHubInput = {
  clientId: string;
  publish: Publisher["publish"];
  report: Report;
  waits: Waits;
};

type QueryCall = {
  target: ScreenTarget;
  name: string;
  content: Uint8Array;
  timeoutMs: number;
};

type QueryHub = {
  replyTo: (target: ScreenTarget) => string;
  receive: (delivery: Delivery) => void;
  call: (query: QueryCall) => Promise<Response>;
};

type AnswerField = Exclude<keyof Response, "error" | "Ok">;

export type {
  AnswerField,
  AvailableStoriesFilter,
  GatewayQueries,
  QueryCall,
  QueryHub,
  QueryHubInput,
  QueryOptions,
};
