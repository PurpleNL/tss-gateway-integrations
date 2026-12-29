import type {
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
} from "../protos/events.js";
import type { Report } from "../types.js";
import type { Waits } from "../waits/types.js";
import type { Delivery } from "../connection/types.js";

/** Every event a player reports, with what it carries. */
type GatewayEventMap = {
  /** A story started. Carries the version that is playing. */
  "story.started": StoryEvent;
  /** The story stopped. The player ignores a new start until its state is `NONE`. */
  "story.stopped": StoryEvent;
  /** The master volume changed. */
  "story.master-volume-changed": MasterVolumeChangedEvent;
  /** A scene change started, carries the scene it leads to. */
  "scene.changing": SceneEvent;
  /** The scene finished changing. */
  "scene.changed": SceneEvent;
  /** An asset is fully shown. */
  "asset.shown": AssetEvent;
  /** An asset is fully hidden. */
  "asset.hidden": AssetEvent;
  /** An asset started playing. */
  "asset.playing": AssetEvent;
  /** An asset was paused. */
  "asset.paused": AssetEvent;
  /** An asset was muted. */
  "asset.muted": AssetEvent;
  /** An asset was unmuted. */
  "asset.unmuted": AssetEvent;
  /** The volume of an asset changed. */
  "asset.volume-changed": AssetVolumeChangedEvent;
  /** A seek changed the position of an asset. */
  "asset.seek-ended": AssetProgressChangedEvent;
  /** The page of a pdf asset changed. */
  "asset.page-changed": AssetPageChangedEvent;
  /** The content of a text or image asset changed. */
  "asset.content-changed": AssetEvent;
  /** An asset moved. */
  "asset.moved": AssetMovedEvent;
  /** An asset was resized or repositioned. */
  "asset.resized": AssetResizedEvent;
  /** The crop of an asset changed. */
  "asset.cropped": AssetCroppedEvent;
  /** A looping video or sound started over. */
  "asset.looped": AssetEvent;
  /** A video or sound that does not loop reached its end. */
  "asset.completed": AssetEvent;
  /** The page of a url asset changed, whatever caused it. */
  "asset.url-changed": AssetUrlChangedEvent;
  /** The player went into the screensaver scene. */
  "screensaver.entered": ScreensaverEvent;
  /** The player left the screensaver scene for another one. */
  "screensaver.exited": ScreensaverEvent;
  /** A touch landed on the screen. */
  "interaction.down": InteractionEvent;
  /** A touch moved, reported at most every 0.1 second. */
  "interaction.drag": InteractionEvent;
  /** A press on an asset was held. */
  "interaction.longpress": InteractionEvent;
  /** A touch was released. */
  "interaction.up": InteractionEvent;
  /** The player is running, reported every second by default. */
  "instance.heartbeat": InstanceHeartbeatEvent;
  /** The playback state of the player changed. */
  "instance.state-changed": InstanceStateChangedEvent;
};

/** The name of an event, such as `"story.started"`. */
type GatewayEventName = keyof GatewayEventMap;

/** Options of {@link GatewayEvents.waitFor}. */
type WaitForOptions<Event> = {
  /**
   * Picks the event to wait for, for example by its `uuid`.
   *
   * @defaultValue the first one that arrives
   */
  where?: (event: Event) => boolean;
  /**
   * How long to wait, in milliseconds.
   *
   * @defaultValue `5000`
   */
  timeoutMs?: number;
};

/**
 * What one player reports. Events published while the connection is down are not
 * received.
 */
type GatewayEvents = {
  /**
   * Calls a listener for every event with this name, until you stop it.
   *
   * @returns Stops listening.
   *
   * @example
   * ```ts
   * const stop = screen.events.on("scene.changed", ({ sceneIndex }) => {
   *   console.log(`Now at scene ${sceneIndex}`);
   * });
   *
   * stop();
   * ```
   */
  on: <Name extends GatewayEventName>(
    name: Name,
    listener: (event: GatewayEventMap[Name]) => void,
  ) => () => void;
  /**
   * Waits for one event. It listens from the moment you call it, so call it before the
   * request that causes the event, and await it after.
   *
   * @returns The event.
   * @throws `GatewayTimeoutError` when it does not arrive in time. Around a story
   * start, a story stop or a scene change an event can go missing although the player
   * did what you asked, so check with a query there.
   *
   * @example
   * ```ts
   * const started = screen.events.waitFor("story.started", {
   *   where: ({ uuid }) => uuid === storyUuid,
   *   timeoutMs: 30_000,
   * });
   *
   * await screen.requests.startStory(storyUuid);
   * await started;
   * ```
   */
  waitFor: <Name extends GatewayEventName>(
    name: Name,
    options?: WaitForOptions<GatewayEventMap[Name]>,
  ) => Promise<GatewayEventMap[Name]>;
};

type EventHubInput = {
  report: Report;
  waits: Waits;
};

type Subscription<Name extends GatewayEventName> = {
  name: Name;
  address: string;
  listener: (event: GatewayEventMap[Name]) => void;
};

type EventHub = {
  receive: (delivery: Delivery) => void;
  onAnyScreen: GatewayEvents["on"];
  forScreen: (address: string) => GatewayEvents;
};

type Handler = (content: Uint8Array) => void;

export type {
  EventHub,
  EventHubInput,
  GatewayEventMap,
  GatewayEventName,
  GatewayEvents,
  Handler,
  Subscription,
  WaitForOptions,
};
