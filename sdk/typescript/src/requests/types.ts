import type { UrlTouch } from "../protos/models.js";
import type { InstanceTouchRequest } from "../protos/requests.js";
import type { Publisher } from "../connection/types.js";
import type { RequestScope, ScreenTarget } from "../types.js";

/** Options every request takes. */
type RequestOptions = {
  /**
   * Which players the request reaches: this screen, every screen of its setup, or
   * every screen at its location.
   *
   * @defaultValue `"screen"`
   */
  scope?: RequestScope;
};

/** Options of {@link GatewayRequests.startStory}. */
type StartStoryOptions = RequestOptions & {
  /**
   * The version to start.
   *
   * @defaultValue the newest version the player has
   */
  version?: number;
  /**
   * Leaves the last played time of the story as it is, for automated tests.
   *
   * @defaultValue `false`
   */
  suppressPlaybackTracking?: boolean;
};

/** Options of {@link GatewayRequests.fireTrigger}. */
type FireTriggerOptions = RequestOptions & {
  /**
   * For actions that toggle: `true` always shows, `false` always hides.
   *
   * @defaultValue toggles
   */
  state?: boolean;
};

/**
 * Names an asset by the integration id from TSS Compose, or by its uuid. An integration
 * id can belong to several assets, the request then applies to each of them.
 */
type AssetRef =
  | { integrationId: string; uuid?: never }
  | { uuid: string; integrationId?: never };

/**
 * Names a scene by its integration id, its uuid, or its index. The screensaver scene is
 * index 0, the other scenes count from 1.
 */
type SceneRef =
  | { integrationId: string; uuid?: never; sceneIndex?: never }
  | { uuid: string; integrationId?: never; sceneIndex?: never }
  | { sceneIndex: number; integrationId?: never; uuid?: never };

/** The bottom left corner of an asset, in canvas pixels. */
type AssetPosition = {
  left: number;
  bottom: number;
};

/** Position and size in canvas pixels. What is left out keeps its value. */
type AssetBounds = {
  left?: number;
  bottom?: number;
  width?: number;
  height?: number;
};

/** Where to animate an asset to, in canvas pixels. What is left out keeps its value. */
type AssetAnimation = {
  /** How long the animation takes, in milliseconds. */
  animationTimeInMs: number;
  /** Left edge of the asset. */
  x?: number;
  /** Bottom edge of the asset. */
  y?: number;
  width?: number;
  height?: number;
};

/**
 * How many pixels to cut from each original edge of an asset, 0 or more. What is left
 * out keeps its value.
 */
type AssetMargins = {
  left?: number;
  top?: number;
  right?: number;
  bottom?: number;
};

/**
 * One step of a touch on the page of a url asset: its `type`, the position from 0 to 1,
 * and a `touchId` that tells fingers apart, 0 when left out.
 */
type UrlAssetTouch = Omit<UrlTouch, "touchId"> & { touchId?: number };

/**
 * One step of a touch on the screen: its `type`, the position from 0 to 1 counted from
 * the top left, and a `touchId` that tells fingers apart, 0 when left out.
 */
type InstanceTouch = Omit<InstanceTouchRequest, "touchId"> & {
  touchId?: number;
};

/** A running stream of a url asset. */
type UrlAssetStream = {
  /** Uuid of the streamed asset. */
  uuid: string;
  /** From the answer to `GatewayQueries.offerUrlAssetStream`. */
  sessionId: string;
};

/** The room a viewer has for a stream, in device pixels. */
type UrlAssetStreamSize = {
  maxWidth: number;
  maxHeight: number;
};

/**
 * Tells a player to do something.
 *
 * A request resolves once the gateway accepted it. That does not mean that the player
 * did it: the player ignores a request that makes no sense at that moment, such as
 * showing an asset that is visible. Wait for the event named at each request to know.
 *
 * Every request rejects when the connection is down or the client is closed, when the
 * gateway refuses it, or when the gateway does not accept it within 5 seconds. A
 * request that does not reach its player within 5 seconds is dropped.
 */
type GatewayRequests = {
  /** Starts a story, when none is running. Confirmed by `story.started`. */
  startStory: (storyUuid: string, options?: StartStoryOptions) => Promise<void>;
  /** Stops the running story. Confirmed by `story.stopped`. */
  stopStory: (options?: RequestOptions) => Promise<void>;
  /**
   * Changes the master volume, from 0 to 1. Confirmed by `story.master-volume-changed`.
   */
  changeMasterVolume: (
    volume: number,
    options?: RequestOptions,
  ) => Promise<void>;
  /** Goes to a scene. Confirmed by `scene.changed`. */
  changeScene: (scene: SceneRef, options?: RequestOptions) => Promise<void>;
  /**
   * Goes to the next scene, skipping the screensaver. Confirmed by `scene.changed`.
   */
  nextScene: (options?: RequestOptions) => Promise<void>;
  /**
   * Goes to the previous scene, skipping the screensaver. Confirmed by
   * `scene.changed`.
   */
  previousScene: (options?: RequestOptions) => Promise<void>;
  /** Skips the transition that is running. No event confirms it. */
  skipTransition: (options?: RequestOptions) => Promise<void>;
  /** Shows an asset that is hidden. Confirmed by `asset.shown`. */
  showAsset: (asset: AssetRef, options?: RequestOptions) => Promise<void>;
  /** Hides an asset that is visible. Confirmed by `asset.hidden`. */
  hideAsset: (asset: AssetRef, options?: RequestOptions) => Promise<void>;
  /** Plays a paused video or sound asset. Confirmed by `asset.playing`. */
  playAsset: (asset: AssetRef, options?: RequestOptions) => Promise<void>;
  /** Pauses a playing video or sound asset. Confirmed by `asset.paused`. */
  pauseAsset: (asset: AssetRef, options?: RequestOptions) => Promise<void>;
  /** Mutes a video, sound, url or NDI asset. Confirmed by `asset.muted`. */
  muteAsset: (asset: AssetRef, options?: RequestOptions) => Promise<void>;
  /** Unmutes a video, sound, url or NDI asset. Confirmed by `asset.unmuted`. */
  unmuteAsset: (asset: AssetRef, options?: RequestOptions) => Promise<void>;
  /**
   * Enlarges an asset, and shrinks other enlarged ones. Confirmed by
   * `asset.resized`.
   */
  enlargeAsset: (asset: AssetRef, options?: RequestOptions) => Promise<void>;
  /** Shrinks an enlarged asset back. Confirmed by `asset.resized`. */
  shrinkAsset: (asset: AssetRef, options?: RequestOptions) => Promise<void>;
  /** Goes one page back in a url asset. Confirmed by `asset.url-changed`. */
  goBackUrlAsset: (asset: AssetRef, options?: RequestOptions) => Promise<void>;
  /** Goes one page forward in a url asset. Confirmed by `asset.url-changed`. */
  goForwardUrlAsset: (
    asset: AssetRef,
    options?: RequestOptions,
  ) => Promise<void>;
  /**
   * Loads the original page of a url asset again. Confirmed by `asset.url-changed`.
   */
  goHomeUrlAsset: (asset: AssetRef, options?: RequestOptions) => Promise<void>;
  /** Reloads the page of a url asset. No event confirms it. */
  refreshUrlAsset: (asset: AssetRef, options?: RequestOptions) => Promise<void>;
  /** Shows the navigation panel of a url asset. No event confirms it. */
  enableUrlAssetNavigation: (
    asset: AssetRef,
    options?: RequestOptions,
  ) => Promise<void>;
  /** Hides the navigation panel of a url asset. No event confirms it. */
  disableUrlAssetNavigation: (
    asset: AssetRef,
    options?: RequestOptions,
  ) => Promise<void>;
  /** Enables the on-screen keyboard of a url asset. No event confirms it. */
  enableUrlAssetKeyboard: (
    asset: AssetRef,
    options?: RequestOptions,
  ) => Promise<void>;
  /** Disables the on-screen keyboard of a url asset. No event confirms it. */
  disableUrlAssetKeyboard: (
    asset: AssetRef,
    options?: RequestOptions,
  ) => Promise<void>;
  /**
   * Changes the volume of an asset, from 0 to 1. Confirmed by `asset.volume-changed`.
   */
  changeAssetVolume: (
    asset: AssetRef,
    normalizedVolume: number,
    options?: RequestOptions,
  ) => Promise<void>;
  /**
   * Seeks in a video or sound asset, from 0 (start) to 1 (end). Confirmed by
   * `asset.seek-ended`.
   */
  seekAsset: (
    asset: AssetRef,
    normalizedProgress: number,
    options?: RequestOptions,
  ) => Promise<void>;
  /**
   * Goes to a page of a pdf asset, counted from 0. Confirmed by `asset.page-changed`.
   */
  changeAssetPage: (
    asset: AssetRef,
    page: number,
    options?: RequestOptions,
  ) => Promise<void>;
  /**
   * Changes the text of a text asset, or the image uri of an image asset. Confirmed
   * by `asset.content-changed`.
   */
  changeAssetContent: (
    asset: AssetRef,
    content: string,
    options?: RequestOptions,
  ) => Promise<void>;
  /** Moves a draggable asset. Confirmed by `asset.moved`. */
  moveAsset: (
    asset: AssetRef,
    position: AssetPosition,
    options?: RequestOptions,
  ) => Promise<void>;
  /** Resizes or moves a draggable asset. Confirmed by `asset.resized`. */
  resizeAsset: (
    asset: AssetRef,
    bounds: AssetBounds,
    options?: RequestOptions,
  ) => Promise<void>;
  /**
   * Animates the size and position of an asset. Confirmed by `asset.resized` or
   * `asset.moved`.
   */
  animateAssetRect: (
    asset: AssetRef,
    animation: AssetAnimation,
    options?: RequestOptions,
  ) => Promise<void>;
  /**
   * Crops an asset. A minimal change reports `asset.resized`. Confirmed by
   * `asset.cropped`.
   */
  cropAsset: (
    asset: AssetRef,
    margins: AssetMargins,
    options?: RequestOptions,
  ) => Promise<void>;
  /**
   * Loads another page in a url asset, until the scene ends. Confirmed by
   * `asset.url-changed`.
   */
  changeUrlAssetUrl: (
    asset: AssetRef,
    url: string,
    options?: RequestOptions,
  ) => Promise<void>;
  /**
   * Types a key on the page of a url asset, a character or a name such as `"Enter"`.
   * No event confirms it.
   */
  sendUrlAssetInput: (
    asset: AssetRef,
    key: string,
    options?: RequestOptions,
  ) => Promise<void>;
  /** Touches the page of a url asset. No event confirms it. */
  sendUrlAssetTouch: (
    asset: AssetRef,
    touch: UrlAssetTouch,
    options?: RequestOptions,
  ) => Promise<void>;
  /** Changes the size of a running stream. No event confirms it. */
  resizeUrlAssetStream: (
    stream: UrlAssetStream,
    size: UrlAssetStreamSize,
  ) => Promise<void>;
  /** Stops a running stream. Other viewers keep theirs. No event confirms it. */
  stopUrlAssetStream: (stream: UrlAssetStream) => Promise<void>;
  /** Fires a trigger of the running story. What it does reports its own events. */
  fireTrigger: (
    triggerUuid: string,
    options?: FireTriggerOptions,
  ) => Promise<void>;
  /** Touches the screen, as if a finger did. Reported as an `interaction` event. */
  sendInstanceTouch: (
    touch: InstanceTouch,
    options?: RequestOptions,
  ) => Promise<void>;
};

type RequestsInput = {
  clientId: string;
  target: ScreenTarget;
  publish: Publisher["publish"];
};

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
  RequestsInput,
  SceneRef,
  StartStoryOptions,
  UrlAssetStream,
  UrlAssetStreamSize,
  UrlAssetTouch,
};
