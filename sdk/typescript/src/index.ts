export { GatewayClient } from "./client/gateway-client.js";
export type { GatewayScreen } from "./client/types.js";
export { GatewayError, GatewayTimeoutError } from "./errors.js";
export type {
  GatewayEventMap,
  GatewayEventName,
  GatewayEvents,
  WaitForOptions,
} from "./events/types.js";
export {
  AssetEvent_AssetChangeCause as AssetChangeCause,
  SceneChangeCause,
} from "./protos/events.js";
export type {
  AssetCroppedEvent,
  AssetEvent,
  AssetMovedEvent,
  AssetPageChangedEvent,
  AssetProgressChangedEvent,
  AssetResizedEvent,
  AssetUrlChangedEvent,
  AssetVolumeChangedEvent,
  InstanceHeartbeatEvent,
  InstanceStateChangedEvent,
  InteractionEvent,
  MasterVolumeChangedEvent,
  SceneEvent,
  ScreensaverEvent,
  StoryEvent,
} from "./protos/events.js";
export {
  UrlTouchType,
  NavigationType,
  TextHorizontalAlignment,
  TextVerticalAlignment,
  ActionType,
  EffectType,
  EaseType,
} from "./protos/models.js";
export type {
  Story,
  Group,
  Screensaver,
  Scene,
  CustomTransition,
  EffectTransition,
  Thumbnails,
  Asset,
  Rectangle,
  Margins,
  UrlData,
  VideoData,
  TextData,
  TextParagraph,
  TextRun,
  SoundData,
  PdfData,
  NdiData,
  ImageData,
  UrlTouch,
  Trigger,
  Action,
} from "./protos/models.js";
export {
  AvailableStoryStatus,
  CorruptedAssetType,
  SortDirection,
  State,
  StorySortBy,
  TouchType,
} from "./protos/requests.js";
export type {
  AvailableScene,
  AvailableScenesResponse,
  AvailableStoriesResponse,
  AvailableStory,
  CorruptedAsset,
  CorruptedAssetsResponse,
  CorruptedScene,
  CurrentStateResponse,
  InstanceInfo,
  StoryDataResponse,
  StoryStatusResponse,
  UrlAssetStreamAnswer,
  UrlAssetStreamOfferRequest,
} from "./protos/requests.js";
export type {
  AvailableStoriesFilter,
  GatewayQueries,
  QueryOptions,
} from "./queries/types.js";
export type {
  AssetAnimation,
  AssetBounds,
  AssetMargins,
  AssetPosition,
  AssetRef,
  FireTriggerOptions,
  GatewayRequests,
  InstanceTouch,
  RequestOptions,
  SceneRef,
  StartStoryOptions,
  UrlAssetStream,
  UrlAssetStreamSize,
  UrlAssetTouch,
} from "./requests/types.js";
export type {
  GatewayClientOptions,
  RequestScope,
  ScreenTarget,
} from "./types.js";
