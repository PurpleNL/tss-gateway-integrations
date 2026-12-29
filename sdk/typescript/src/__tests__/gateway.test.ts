import { afterEach, beforeEach, expect, test } from "bun:test";
import {
  GatewayClient,
  GatewayError,
  GatewayTimeoutError,
  State,
  type GatewayQueries,
  type GatewayScreen,
  type ScreenTarget,
} from "../index.js";
import { InstanceHeartbeatEvent, StoryEvent } from "../protos/events.js";
import {
  AvailableStoriesRequest,
  StoryDataRequest,
  StoryStartRequest,
  UrlAssetStreamOfferRequest,
  type DeepPartial,
  type Response,
} from "../protos/requests.js";
import { newTarget, testOptions } from "../testing/broker.js";
import { startPlayer } from "../testing/start-player.js";
import { startProxy } from "../testing/start-proxy.js";
import type { TcpProxy, TestPlayer } from "../testing/types.js";
import { waitUntil } from "../testing/wait-until.js";

const ANSWERS: Record<string, DeepPartial<Response>> = {
  "story.status": {
    storyStatus: { status: State.RUNNING, storyUuid: "story" },
  },
  "story.available-stories": { availableStories: { count: 7 } },
  "story.available-story": { availableStory: { uuid: "story" } },
  "story.available-scenes": { availableScenes: {} },
  "story.corrupted-assets": { corruptedAssets: { scenes: [{ name: "one" }] } },
  "story.data": { storyData: { story: { uuid: "story" } } },
  "scene.status": { currentState: { storyTitle: "Title" } },
  "instance.info": { instanceInfo: { screenName: "Left" } },
  "asset.stream-offer": { urlAssetStreamAnswer: { sessionId: "session" } },
};

type QueryCase = [
  name: string,
  ask: (queries: GatewayQueries) => Promise<unknown>,
  answer: object,
];

let target: ScreenTarget;
let proxy: TcpProxy;
let player: TestPlayer;
let gateway: GatewayClient;
let screen: GatewayScreen;
let answers: typeof ANSWERS;
let diagnostics: string[];

const sawDiagnostic = (text: string) =>
  diagnostics.some((message) => message.includes(text));

beforeEach(async () => {
  target = newTarget();
  answers = { ...ANSWERS };
  diagnostics = [];
  proxy = await startProxy();
  player = await startPlayer({
    target,
    answer: (name) => answers[name] ?? null,
  });
  gateway = await GatewayClient.connect(
    testOptions({
      host: "127.0.0.1",
      port: proxy.port,
      onDiagnosticMessage: (message) => diagnostics.push(message),
    }),
  );
  screen = await gateway.screen(target);
});

afterEach(async () => {
  await gateway.close();
  await player.close();
  proxy.close();
});

test("starts a story, waits for it and reads its status", async () => {
  const started = screen.events.waitFor("story.started", {
    where: ({ uuid }) => uuid === "story",
  });

  await screen.requests.startStory("story");
  await waitUntil("the request arrived", () => player.requests.length === 1);

  const [request] = player.requests;
  const { storyUuid } = StoryStartRequest.decode(
    request?.content ?? new Uint8Array(),
  );

  expect(request?.properties.contentType).toBe("application/x-protobuf");
  expect(request?.properties.expiration).toBe("5000");

  await player.report("story.started", StoryEvent, { uuid: storyUuid });
  await started;

  const { status } = await screen.queries.getStoryStatus();

  expect(status).toBe(State.RUNNING);
});

const QUERIES: QueryCase[] = [
  [
    "story.status",
    (q) => q.getStoryStatus(),
    { status: State.RUNNING, storyUuid: "story" },
  ],
  [
    "story.available-stories",
    (q) => q.getAvailableStories({ limit: 10 }),
    { count: 7 },
  ],
  [
    "story.available-story",
    (q) => q.getAvailableStory("story"),
    { uuid: "story" },
  ],
  ["story.available-scenes", (q) => q.getAvailableScenes(), { scenes: [] }],
  [
    "story.corrupted-assets",
    (q) => q.getCorruptedAssets(),
    { scenes: [{ name: "one" }] },
  ],
  [
    "story.data",
    (q) => q.getStoryData("story", 3),
    { story: { uuid: "story" } },
  ],
  ["scene.status", (q) => q.getSceneStatus(), { storyTitle: "Title" }],
  ["instance.info", (q) => q.getInstanceInfo(), { screenName: "Left" }],
  [
    "asset.stream-offer",
    (q) => q.offerUrlAssetStream({ uuid: "asset", sdp: "offer" }),
    { sessionId: "session" },
  ],
];

test.each(QUERIES)("asks for %s", async (name, ask, answer) => {
  expect(await ask(screen.queries)).toMatchObject(answer);

  const [query] = player.queries;

  expect(query?.routingKey).toEndWith(`.${name}`);
  expect(query?.properties.expiration).toBe("15000");
});

test("sends along what a query is about", async () => {
  await screen.queries.getAvailableStories({ limit: 10, search: "demo" });
  await screen.queries.getStoryData("story", 3);
  await screen.queries.offerUrlAssetStream({ uuid: "a", sdp: "b" });

  const [stories, data, offer] = player.queries.map(({ content }) => content);
  const none = new Uint8Array();

  expect(AvailableStoriesRequest.decode(stories ?? none)).toMatchObject({
    limit: 10,
    search: "demo",
  });
  expect(StoryDataRequest.decode(data ?? none)).toEqual({
    uuid: "story",
    version: 3,
  });
  expect(UrlAssetStreamOfferRequest.decode(offer ?? none)).toMatchObject({
    uuid: "a",
    sdp: "b",
  });
});

test("throws the error code of the player", async () => {
  answers["story.data"] = { error: { code: 147, message: "No such story" } };

  const asking = screen.queries.getStoryData("missing", 1);

  await expect(asking).rejects.toBeInstanceOf(GatewayError);
  await expect(asking).rejects.toMatchObject({
    code: 147,
    message: "No such story",
  });
});

test("throws on an answer to another question", async () => {
  answers["story.status"] = { instanceInfo: { screenName: "Left" } };

  await expect(screen.queries.getStoryStatus()).rejects.toThrow(
    "something else",
  );
});

test("gives up on a query that gets no answer", async () => {
  delete answers["story.status"];

  await expect(
    screen.queries.getStoryStatus({ timeoutMs: 50 }),
  ).rejects.toBeInstanceOf(GatewayTimeoutError);

  const [query] = player.queries;

  expect(query?.properties.expiration).toBe("50");
});

test("matches concurrent answers to their own query", async () => {
  const [status, info, scene] = await Promise.all([
    screen.queries.getStoryStatus(),
    screen.queries.getInstanceInfo(),
    screen.queries.getSceneStatus(),
  ]);

  expect(status.storyUuid).toBe("story");
  expect(info.screenName).toBe("Left");
  expect(scene.storyTitle).toBe("Title");
});

test("keeps the answers of two clients with the same id apart", async () => {
  const other = await GatewayClient.connect(testOptions());
  const otherScreen = await other.screen(target);

  await Promise.all([
    otherScreen.queries.getStoryStatus(),
    screen.queries.getStoryStatus(),
  ]);
  await other.close();

  expect(diagnostics).toEqual([]);
});

test("finds the players that are running", async () => {
  const second = newTarget(4);
  const secondPlayer = await startPlayer({ target: second });
  const found: string[] = [];

  const stop = await gateway.onHeartbeat(({ setupUuid, screenId }) => {
    found.push(`${setupUuid}.${screenId}`);
  });

  await player.report("instance.heartbeat", InstanceHeartbeatEvent, target);
  await secondPlayer.report(
    "instance.heartbeat",
    InstanceHeartbeatEvent,
    second,
  );
  await waitUntil("both were found", () => found.length >= 2);
  stop();
  await secondPlayer.close();

  expect(found).toEqual([`${target.setupUuid}.0`, `${second.setupUuid}.4`]);
});

test("does everything again after recovering", async () => {
  const started: string[] = [];
  const heartbeats: number[] = [];

  screen.events.on("story.started", ({ uuid }) => started.push(uuid));
  await gateway.onHeartbeat(({ screenId }) => heartbeats.push(screenId));

  proxy.block();
  proxy.cut();
  await waitUntil("a retry failed", () => sawDiagnostic("recovery failed"));

  await expect(screen.requests.stopStory()).rejects.toThrow("recovering");
  await expect(screen.queries.getStoryStatus()).rejects.toThrow("recovering");

  proxy.unblock();
  await waitUntil("it recovered", () => sawDiagnostic("recovered"));

  await screen.requests.stopStory();
  await screen.queries.getStoryStatus();
  await player.report("story.started", StoryEvent, { uuid: "after" });
  await player.report("instance.heartbeat", InstanceHeartbeatEvent, target);
  await waitUntil("the events arrived", () => heartbeats.length === 1);

  expect(started).toEqual(["after"]);
  expect(player.requests).toHaveLength(1);
});

test("ends what is still running when it closes", async () => {
  delete answers["story.status"];

  const ended = Promise.allSettled([
    screen.queries.getStoryStatus(),
    screen.events.waitFor("story.started"),
  ]);

  await waitUntil("the query arrived", () => player.queries.length === 1);
  await gateway.close();

  for (const result of await ended) {
    expect(result).toMatchObject({
      status: "rejected",
      reason: { message: "The client is closed." },
    });
  }

  await expect(screen.requests.stopStory()).rejects.toThrow("closed");
});

test("survives a listener that throws", () => {
  const script = `
    import { createEventHub } from "./src/events/create-event-hub.ts";
    import { createWaits } from "./src/waits/create-waits.ts";
    const hub = createEventHub({ report: () => {}, waits: createWaits() });
    const events = hub.forScreen("l.s.0");
    process.on("uncaughtException", ({ message }) => console.log("uncaught", message));
    events.on("story.stopped", () => { throw new Error("listener bug"); });
    hub.receive({ routingKey: "tss.play.l.s.0.story.stopped", content: new Uint8Array() });
    console.log("received");
  `;
  const { stdout } = Bun.spawnSync(["bun", "-e", script]);

  expect(stdout.toString()).toBe("received\nuncaught listener bug\n");
});

test("does not end the process on a wait that is never awaited", () => {
  const script = `
    import { createEventHub } from "./src/events/create-event-hub.ts";
    import { createWaits } from "./src/waits/create-waits.ts";
    const hub = createEventHub({ report: () => {}, waits: createWaits() });
    const events = hub.forScreen("l.s.0");
    events.waitFor("story.started", { timeoutMs: 5 });
    setTimeout(() => console.log("still here"), 30);
  `;
  const { stdout, exitCode } = Bun.spawnSync(["bun", "-e", script]);

  expect(stdout.toString()).toBe("still here\n");
  expect(exitCode).toBe(0);
});
