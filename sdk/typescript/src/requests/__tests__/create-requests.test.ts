import { expect, test } from "bun:test";
import type { Publication } from "../../connection/types.js";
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
  TouchType,
  TriggerFireRequest,
  UrlAssetInputRequest,
  UrlAssetStreamResizeRequest,
  UrlAssetStreamStopRequest,
  UrlAssetTouchRequest,
  VolumeChangeRequest,
  type MessageFns,
} from "../../protos/requests.js";
import { UrlTouchType } from "../../protos/models.js";
import { createRequests } from "../create-requests.js";
import type { GatewayRequests } from "../types.js";

const TARGET = { locationUuid: "loc", setupUuid: "set", screenId: 2 };

const byId = { integrationId: "video" };
const byUuid = { uuid: "asset-uuid" };

type Case = [
  name: keyof GatewayRequests,
  send: (requests: GatewayRequests) => Promise<void>,
  action: string,
  type?: Pick<MessageFns<unknown>, "decode"> & {
    fromPartial: (fields: object) => unknown;
  },
  fields?: object,
];

const record = () => {
  const sent: Publication[] = [];

  const requests = createRequests({
    clientId: "app",
    target: TARGET,
    publish: (publication) => {
      sent.push(publication);

      return Promise.resolve();
    },
  });

  return { sent, requests };
};

const CASES: Case[] = [
  [
    "startStory",
    (r) =>
      r.startStory("story", { version: 3, suppressPlaybackTracking: true }),
    "story.start",
    StoryStartRequest,
    { storyUuid: "story", version: 3, suppressPlaybackTracking: true },
  ],
  ["stopStory", (r) => r.stopStory(), "story.stop"],
  [
    "changeMasterVolume",
    (r) => r.changeMasterVolume(0.5),
    "story.volume",
    VolumeChangeRequest,
    { volume: 0.5 },
  ],
  [
    "changeScene",
    (r) => r.changeScene({ sceneIndex: 0 }),
    "scene.change",
    SceneChangeRequest,
    { sceneIndex: 0 },
  ],
  ["nextScene", (r) => r.nextScene(), "scene.next"],
  ["previousScene", (r) => r.previousScene(), "scene.previous"],
  ["skipTransition", (r) => r.skipTransition(), "scene.skip-transition"],
  ["showAsset", (r) => r.showAsset(byId), "asset.show", AssetRequest, byId],
  ["hideAsset", (r) => r.hideAsset(byUuid), "asset.hide", AssetRequest, byUuid],
  ["playAsset", (r) => r.playAsset(byId), "asset.play", AssetRequest, byId],
  ["pauseAsset", (r) => r.pauseAsset(byId), "asset.pause", AssetRequest, byId],
  ["muteAsset", (r) => r.muteAsset(byId), "asset.mute", AssetRequest, byId],
  [
    "unmuteAsset",
    (r) => r.unmuteAsset(byId),
    "asset.unmute",
    AssetRequest,
    byId,
  ],
  [
    "enlargeAsset",
    (r) => r.enlargeAsset(byId),
    "asset.enlarge",
    AssetRequest,
    byId,
  ],
  [
    "shrinkAsset",
    (r) => r.shrinkAsset(byId),
    "asset.shrink",
    AssetRequest,
    byId,
  ],
  [
    "goBackUrlAsset",
    (r) => r.goBackUrlAsset(byId),
    "asset.back",
    AssetRequest,
    byId,
  ],
  [
    "goForwardUrlAsset",
    (r) => r.goForwardUrlAsset(byId),
    "asset.forward",
    AssetRequest,
    byId,
  ],
  [
    "goHomeUrlAsset",
    (r) => r.goHomeUrlAsset(byId),
    "asset.home",
    AssetRequest,
    byId,
  ],
  [
    "refreshUrlAsset",
    (r) => r.refreshUrlAsset(byId),
    "asset.refresh",
    AssetRequest,
    byId,
  ],
  [
    "enableUrlAssetNavigation",
    (r) => r.enableUrlAssetNavigation(byId),
    "asset.navigation-on",
    AssetRequest,
    byId,
  ],
  [
    "disableUrlAssetNavigation",
    (r) => r.disableUrlAssetNavigation(byId),
    "asset.navigation-off",
    AssetRequest,
    byId,
  ],
  [
    "enableUrlAssetKeyboard",
    (r) => r.enableUrlAssetKeyboard(byId),
    "asset.keyboard-on",
    AssetRequest,
    byId,
  ],
  [
    "disableUrlAssetKeyboard",
    (r) => r.disableUrlAssetKeyboard(byId),
    "asset.keyboard-off",
    AssetRequest,
    byId,
  ],
  [
    "changeAssetVolume",
    (r) => r.changeAssetVolume(byUuid, 0.25),
    "asset.volume",
    AssetVolumeChangeRequest,
    { ...byUuid, normalizedVolume: 0.25 },
  ],
  [
    "seekAsset",
    (r) => r.seekAsset(byId, 0.75),
    "asset.seek",
    AssetSeekRequest,
    { ...byId, normalizedProgress: 0.75 },
  ],
  [
    "changeAssetPage",
    (r) => r.changeAssetPage(byId, 4),
    "asset.page",
    AssetPageChangeRequest,
    { ...byId, page: 4 },
  ],
  [
    "changeAssetContent",
    (r) => r.changeAssetContent(byId, "hello"),
    "asset.content",
    AssetContentChangeRequest,
    { ...byId, content: "hello" },
  ],
  [
    "moveAsset",
    (r) => r.moveAsset(byId, { left: 10, bottom: 20 }),
    "asset.move",
    AssetMoveRequest,
    { ...byId, left: 10, bottom: 20 },
  ],
  [
    "resizeAsset",
    (r) => r.resizeAsset(byId, { left: 0, width: 300 }),
    "asset.resize",
    AssetResizeRequest,
    { ...byId, left: 0, width: 300 },
  ],
  [
    "animateAssetRect",
    (r) => r.animateAssetRect(byId, { animationTimeInMs: 500, x: 0, y: 5 }),
    "asset.animate-rect",
    AssetAnimateRectRequest,
    { ...byId, animationTimeInMs: 500, x: 0, y: 5 },
  ],
  [
    "cropAsset",
    (r) => r.cropAsset(byId, { top: 0, right: 7 }),
    "asset.crop",
    AssetCropRequest,
    { ...byId, top: 0, right: 7 },
  ],
  [
    "changeUrlAssetUrl",
    (r) => r.changeUrlAssetUrl(byId, "https://example.com"),
    "asset.change-url",
    AssetUrlChangeRequest,
    { ...byId, url: "https://example.com" },
  ],
  [
    "sendUrlAssetInput",
    (r) => r.sendUrlAssetInput(byId, "Enter"),
    "asset.input",
    UrlAssetInputRequest,
    { ...byId, key: "Enter" },
  ],
  [
    "sendUrlAssetTouch",
    (r) =>
      r.sendUrlAssetTouch(byId, { type: UrlTouchType.MOVE, x: 0.5, y: 0.25 }),
    "asset.touch",
    UrlAssetTouchRequest,
    { ...byId, touch: { type: UrlTouchType.MOVE, x: 0.5, y: 0.25 } },
  ],
  [
    "resizeUrlAssetStream",
    (r) =>
      r.resizeUrlAssetStream(
        { uuid: "asset-uuid", sessionId: "session" },
        { maxWidth: 640, maxHeight: 360 },
      ),
    "asset.stream-resize",
    UrlAssetStreamResizeRequest,
    { ...byUuid, sessionId: "session", maxWidth: 640, maxHeight: 360 },
  ],
  [
    "stopUrlAssetStream",
    (r) => r.stopUrlAssetStream({ uuid: "asset-uuid", sessionId: "session" }),
    "asset.stream-stop",
    UrlAssetStreamStopRequest,
    { ...byUuid, sessionId: "session" },
  ],
  [
    "fireTrigger",
    (r) => r.fireTrigger("trigger", { state: false }),
    "trigger.fire",
    TriggerFireRequest,
    { triggerUuid: "trigger", state: false },
  ],
  [
    "sendInstanceTouch",
    (r) =>
      r.sendInstanceTouch({
        type: TouchType.TOUCH_TYPE_END,
        x: 0.5,
        y: 0.25,
        touchId: 3,
      }),
    "instance.touch",
    InstanceTouchRequest,
    { type: TouchType.TOUCH_TYPE_END, x: 0.5, y: 0.25, touchId: 3 },
  ],
];

test.each(CASES)("%s", async (_name, send, action, type, fields) => {
  const { sent, requests } = record();

  await send(requests);

  expect(sent).toHaveLength(1);

  const [publication] = sent;

  expect(publication).toMatchObject({
    exchange: "tss-requests-publish",
    routingKey: `tss.app.loc.set.2.${action}`,
    expirationMs: 5000,
  });

  const content = publication?.content ?? new Uint8Array();

  if (type && fields) {
    expect(type.decode(content)).toEqual(type.fromPartial(fields));
  } else {
    expect(content).toHaveLength(0);
  }
});

test("every request is tested above", () => {
  const { requests } = record();
  const tested = CASES.map(([name]) => name);

  expect(tested.toSorted()).toEqual(
    Object.keys(requests).toSorted() as typeof tested,
  );
});

test.each([
  { scope: "screen", address: "loc.set.2" },
  { scope: "setup", address: "loc.set" },
  { scope: "location", address: "loc" },
] as const)("reaches the whole $scope", async ({ scope, address }) => {
  const { sent, requests } = record();

  await requests.stopStory({ scope });
  await requests.startStory("story", { scope });
  await requests.showAsset(byId, { scope });

  const keys = sent.map(({ routingKey }) => routingKey);

  expect(keys).toEqual([
    `tss.app.${address}.story.stop`,
    `tss.app.${address}.story.start`,
    `tss.app.${address}.asset.show`,
  ]);
});

test("leaves out what was not given, and keeps a zero", async () => {
  const { sent, requests } = record();

  await requests.cropAsset(byId, { left: 0 });
  await requests.startStory("story");

  const [crop, start] = sent.map(({ content }) => content);
  const margins = AssetCropRequest.decode(crop ?? new Uint8Array());
  const story = StoryStartRequest.decode(start ?? new Uint8Array());

  expect(margins.left).toBe(0);
  expect(margins.right).toBeUndefined();
  expect(story.version).toBeUndefined();
});

test("rejects a value that cannot be sent", async () => {
  const { sent, requests } = record();

  await expect(requests.changeAssetPage(byId, 1.5)).rejects.toThrow();

  expect(sent).toEqual([]);
});
