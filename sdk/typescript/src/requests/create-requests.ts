import { addressOf } from "../address.js";
import { encode } from "../encode.js";
import {
  AssetAnimateRectRequest,
  AssetContentChangeRequest,
  AssetCropRequest,
  AssetMoveRequest,
  AssetPageChangeRequest,
  AssetRequest,
  AssetResizeRequest,
  AssetSeekRequest,
  AssetUrlChangeRequest,
  AssetVolumeChangeRequest,
  InstanceTouchRequest,
  SceneChangeRequest,
  StoryStartRequest,
  TriggerFireRequest,
  UrlAssetInputRequest,
  UrlAssetStreamResizeRequest,
  UrlAssetStreamStopRequest,
  UrlAssetTouchRequest,
  VolumeChangeRequest,
  type DeepPartial,
  type MessageFns,
} from "../protos/requests.js";
import type {
  AssetRef,
  GatewayRequests,
  RequestOptions,
  RequestsInput,
} from "./types.js";

const REQUEST_EXCHANGE = "tss-requests-publish";
const EXPIRATION_MS = 5000;

const createRequests = ({
  clientId,
  target,
  publish,
}: RequestsInput): GatewayRequests => {
  const send = async (
    action: string,
    content: Uint8Array,
    { scope }: RequestOptions = {},
  ) => {
    const address = addressOf(target, scope);

    await publish({
      exchange: REQUEST_EXCHANGE,
      routingKey: `tss.${clientId}.${address}.${action}`,
      content,
      expirationMs: EXPIRATION_MS,
    });
  };

  const sendEmpty = (action: string, options?: RequestOptions) =>
    send(action, new Uint8Array(), options);

  const sendMessage = async <T>(
    action: string,
    type: MessageFns<T>,
    fields: DeepPartial<T>,
    options?: RequestOptions,
  ) => {
    const content = encode(type, fields);

    await send(action, content, options);
  };

  const sendAsset = (
    action: string,
    asset: AssetRef,
    options?: RequestOptions,
  ) => sendMessage(action, AssetRequest, asset, options);

  return {
    startStory: (
      storyUuid,
      { version, suppressPlaybackTracking, ...options } = {},
    ) =>
      sendMessage(
        "story.start",
        StoryStartRequest,
        { storyUuid, version, suppressPlaybackTracking },
        options,
      ),
    stopStory: (options) => sendEmpty("story.stop", options),
    changeMasterVolume: (volume, options) =>
      sendMessage("story.volume", VolumeChangeRequest, { volume }, options),
    changeScene: (scene, options) =>
      sendMessage("scene.change", SceneChangeRequest, scene, options),
    nextScene: (options) => sendEmpty("scene.next", options),
    previousScene: (options) => sendEmpty("scene.previous", options),
    skipTransition: (options) => sendEmpty("scene.skip-transition", options),
    showAsset: (asset, options) => sendAsset("asset.show", asset, options),
    hideAsset: (asset, options) => sendAsset("asset.hide", asset, options),
    playAsset: (asset, options) => sendAsset("asset.play", asset, options),
    pauseAsset: (asset, options) => sendAsset("asset.pause", asset, options),
    muteAsset: (asset, options) => sendAsset("asset.mute", asset, options),
    unmuteAsset: (asset, options) => sendAsset("asset.unmute", asset, options),
    enlargeAsset: (asset, options) =>
      sendAsset("asset.enlarge", asset, options),
    shrinkAsset: (asset, options) => sendAsset("asset.shrink", asset, options),
    goBackUrlAsset: (asset, options) => sendAsset("asset.back", asset, options),
    goForwardUrlAsset: (asset, options) =>
      sendAsset("asset.forward", asset, options),
    goHomeUrlAsset: (asset, options) => sendAsset("asset.home", asset, options),
    refreshUrlAsset: (asset, options) =>
      sendAsset("asset.refresh", asset, options),
    enableUrlAssetNavigation: (asset, options) =>
      sendAsset("asset.navigation-on", asset, options),
    disableUrlAssetNavigation: (asset, options) =>
      sendAsset("asset.navigation-off", asset, options),
    enableUrlAssetKeyboard: (asset, options) =>
      sendAsset("asset.keyboard-on", asset, options),
    disableUrlAssetKeyboard: (asset, options) =>
      sendAsset("asset.keyboard-off", asset, options),
    changeAssetVolume: (asset, normalizedVolume, options) =>
      sendMessage(
        "asset.volume",
        AssetVolumeChangeRequest,
        { ...asset, normalizedVolume },
        options,
      ),
    seekAsset: (asset, normalizedProgress, options) =>
      sendMessage(
        "asset.seek",
        AssetSeekRequest,
        { ...asset, normalizedProgress },
        options,
      ),
    changeAssetPage: (asset, page, options) =>
      sendMessage(
        "asset.page",
        AssetPageChangeRequest,
        { ...asset, page },
        options,
      ),
    changeAssetContent: (asset, content, options) =>
      sendMessage(
        "asset.content",
        AssetContentChangeRequest,
        { ...asset, content },
        options,
      ),
    moveAsset: (asset, position, options) =>
      sendMessage(
        "asset.move",
        AssetMoveRequest,
        { ...position, ...asset },
        options,
      ),
    resizeAsset: (asset, bounds, options) =>
      sendMessage(
        "asset.resize",
        AssetResizeRequest,
        { ...bounds, ...asset },
        options,
      ),
    animateAssetRect: (asset, animation, options) =>
      sendMessage(
        "asset.animate-rect",
        AssetAnimateRectRequest,
        { ...animation, ...asset },
        options,
      ),
    cropAsset: (asset, margins, options) =>
      sendMessage(
        "asset.crop",
        AssetCropRequest,
        { ...margins, ...asset },
        options,
      ),
    changeUrlAssetUrl: (asset, url, options) =>
      sendMessage(
        "asset.change-url",
        AssetUrlChangeRequest,
        { ...asset, url },
        options,
      ),
    sendUrlAssetInput: (asset, key, options) =>
      sendMessage(
        "asset.input",
        UrlAssetInputRequest,
        { ...asset, key },
        options,
      ),
    sendUrlAssetTouch: (asset, touch, options) =>
      sendMessage(
        "asset.touch",
        UrlAssetTouchRequest,
        { ...asset, touch },
        options,
      ),
    resizeUrlAssetStream: (stream, size) =>
      sendMessage("asset.stream-resize", UrlAssetStreamResizeRequest, {
        ...stream,
        ...size,
      }),
    stopUrlAssetStream: (stream) =>
      sendMessage("asset.stream-stop", UrlAssetStreamStopRequest, stream),
    fireTrigger: (triggerUuid, { state, ...options } = {}) =>
      sendMessage(
        "trigger.fire",
        TriggerFireRequest,
        { triggerUuid, state },
        options,
      ),
    sendInstanceTouch: (touch, options) =>
      sendMessage("instance.touch", InstanceTouchRequest, touch, options),
  };
};

export { createRequests };
