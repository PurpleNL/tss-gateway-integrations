import { afterEach, beforeEach, expect, test } from "bun:test";
import { encode } from "../../encode.js";
import {
  AssetEvent,
  InstanceHeartbeatEvent,
  StoryEvent,
} from "../../protos/events.js";
import { createWaits } from "../../waits/create-waits.js";
import type { Waits } from "../../waits/types.js";
import { createEventHub } from "../create-event-hub.js";
import type { EventHub } from "../types.js";

const SCREEN = "loc.set.0";

let waits: Waits;
let hub: EventHub;
let reports: string[];

const receive = (name: string, content: Uint8Array, screen = SCREEN) =>
  hub.receive({ routingKey: `tss.play.${screen}.${name}`, content });

const receiveStory = (uuid: string, screen?: string) =>
  receive("story.started", encode(StoryEvent, { uuid }), screen);

beforeEach(() => {
  reports = [];
  waits = createWaits();
  hub = createEventHub({
    report: (message) => reports.push(message),
    waits,
  });
});

afterEach(() => {
  waits.close();
});

test("keeps calling a listener until it is stopped", async () => {
  const seen: string[] = [];
  const events = hub.forScreen(SCREEN);
  const stop = events.on("story.started", ({ uuid }) => seen.push(uuid));

  receiveStory("first");
  receiveStory("second");
  await Bun.sleep(0);
  stop();
  receiveStory("third");
  await Bun.sleep(0);

  expect(seen).toEqual(["first", "second"]);
});

test("passes on only the events of its own screen and name", async () => {
  const seen: string[] = [];
  const events = hub.forScreen(SCREEN);

  events.on("story.started", ({ uuid }) => seen.push(uuid));

  receiveStory("other screen", "loc.set.1");
  receive("story.stopped", encode(StoryEvent, { uuid: "other name" }));
  receiveStory("mine");
  await Bun.sleep(0);

  expect(seen).toEqual(["mine"]);
});

test("hears any screen", async () => {
  const seen: number[] = [];

  hub.onAnyScreen("instance.heartbeat", ({ screenId }) => seen.push(screenId));

  for (const screenId of [0, 5]) {
    const content = encode(InstanceHeartbeatEvent, { screenId });

    receive("instance.heartbeat", content, `loc.set.${screenId}`);
  }

  await Bun.sleep(0);

  expect(seen).toEqual([0, 5]);
});

test("waits for the event it was asked for", async () => {
  const events = hub.forScreen(SCREEN);

  const shown = events.waitFor("asset.shown", {
    where: ({ integrationId }) => integrationId === "video",
  });

  receive("asset.shown", encode(AssetEvent, { integrationId: "image" }));
  receive("asset.shown", encode(AssetEvent, { integrationId: "video" }));

  const { integrationId } = await shown;

  expect(integrationId).toBe("video");
});

test("gives up waiting after the timeout", async () => {
  const events = hub.forScreen(SCREEN);
  const waiting = events.waitFor("story.started", { timeoutMs: 20 });

  await expect(waiting).rejects.toMatchObject({
    name: "GatewayTimeoutError",
    message: "No story.started event arrived within 20 ms.",
  });
});

test("fails the wait when the condition throws", async () => {
  const events = hub.forScreen(SCREEN);

  const waiting = events.waitFor("story.started", {
    where: () => {
      throw new Error("broken condition");
    },
  });

  receiveStory("any");

  await expect(waiting).rejects.toThrow("broken condition");
});

test("ends a wait when the client closes", async () => {
  const events = hub.forScreen(SCREEN);
  const waiting = events.waitFor("story.started");

  waits.close();

  await expect(waiting).rejects.toThrow("closed");
  await expect(events.waitFor("story.started")).rejects.toThrow("closed");
});

test("reports an event it cannot read", async () => {
  const events = hub.forScreen(SCREEN);
  const seen: string[] = [];

  events.on("story.started", ({ uuid }) => seen.push(uuid));

  receive("story.started", new Uint8Array([10, 200]));
  receiveStory("next");
  await Bun.sleep(0);

  expect(reports[0]).toContain("unreadable story.started");
  expect(seen).toEqual(["next"]);
});
