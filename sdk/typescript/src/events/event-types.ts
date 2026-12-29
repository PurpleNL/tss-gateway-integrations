import {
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
import type { MessageFns } from "../protos/events.js";
import type { GatewayEventMap, GatewayEventName } from "./types.js";

const EVENT_TYPES: {
  [Name in GatewayEventName]: MessageFns<GatewayEventMap[Name]>;
} = {
  "story.started": StoryEvent,
  "story.stopped": StoryEvent,
  "story.master-volume-changed": MasterVolumeChangedEvent,
  "scene.changing": SceneEvent,
  "scene.changed": SceneEvent,
  "asset.shown": AssetEvent,
  "asset.hidden": AssetEvent,
  "asset.playing": AssetEvent,
  "asset.paused": AssetEvent,
  "asset.muted": AssetEvent,
  "asset.unmuted": AssetEvent,
  "asset.volume-changed": AssetVolumeChangedEvent,
  "asset.seek-ended": AssetProgressChangedEvent,
  "asset.page-changed": AssetPageChangedEvent,
  "asset.content-changed": AssetEvent,
  "asset.moved": AssetMovedEvent,
  "asset.resized": AssetResizedEvent,
  "asset.cropped": AssetCroppedEvent,
  "asset.looped": AssetEvent,
  "asset.completed": AssetEvent,
  "asset.url-changed": AssetUrlChangedEvent,
  "screensaver.entered": ScreensaverEvent,
  "screensaver.exited": ScreensaverEvent,
  "interaction.down": InteractionEvent,
  "interaction.drag": InteractionEvent,
  "interaction.longpress": InteractionEvent,
  "interaction.up": InteractionEvent,
  "instance.heartbeat": InstanceHeartbeatEvent,
  "instance.state-changed": InstanceStateChangedEvent,
};

export { EVENT_TYPES };
