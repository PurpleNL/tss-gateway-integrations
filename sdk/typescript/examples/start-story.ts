import { setTimeout as sleep } from "node:timers/promises";
import { parseArgs } from "node:util";
import {
  AvailableStoryStatus,
  GatewayClient,
  State,
  type GatewayScreen,
} from "@purplenl/tss-gateway-sdk";

const USAGE = `Usage: GATEWAY_PASSWORD=<password> bun examples/start-story.ts \\
  --host <gateway host> --user <username> \\
  --location <location uuid> --setup <setup uuid> \\
  [--port 5672] [--screen 0] [--story <story uuid>]`;

const TIMEOUT_MS = 30_000;

const readOptions = () => {
  const { values } = parseArgs({
    options: {
      host: { type: "string" },
      port: { type: "string", default: "5672" },
      user: { type: "string" },
      location: { type: "string" },
      setup: { type: "string" },
      screen: { type: "string", default: "0" },
      story: { type: "string" },
    },
  });
  const { host, port, user, location, setup, screen, story } = values;
  const password = process.env.GATEWAY_PASSWORD;

  if (!host || !user || !password || !location || !setup) {
    return null;
  }

  return {
    connection: {
      host,
      port: Number(port),
      username: user,
      password,
      clientId: "sdk-example",
      onDiagnosticMessage: (message: string) => {
        console.log(`[diagnostic] ${message}`);
      },
    },
    target: {
      locationUuid: location,
      setupUuid: setup,
      screenId: Number(screen),
    },
    storyUuid: story,
  };
};

const pickStory = async ({ queries }: GatewayScreen) => {
  const { stories } = await queries.getAvailableStories({ limit: 50 });

  console.log(`The player has ${stories.length} stories:`);

  for (const { name, status } of stories) {
    console.log(`  ${name} (${AvailableStoryStatus[status]})`);
  }

  return stories[0]?.uuid;
};

// A player ignores a start request while a story runs.
const stopRunningStory = async ({
  requests,
  events,
  queries,
}: GatewayScreen) => {
  const { status, storyTitle } = await queries.getStoryStatus();

  if (status === State.NONE) {
    return;
  }

  const ready = events.waitFor("instance.state-changed", {
    where: ({ state }) => state === State.NONE,
    timeoutMs: TIMEOUT_MS,
  });

  await requests.stopStory();
  console.log(`"${storyTitle}" is already running, waiting for it to stop...`);
  await ready;
};

const playStory = async (
  { requests, events, queries }: GatewayScreen,
  storyUuid: string,
) => {
  // Start waiting before the request, or the event can arrive first.
  const started = events.waitFor("story.started", {
    where: ({ uuid }) => uuid === storyUuid,
    timeoutMs: TIMEOUT_MS,
  });

  await requests.startStory(storyUuid);
  console.log(`Requested the player to start story ${storyUuid}, waiting...`);
  await started;
  console.log("The player started the story.");

  const { storyTitle, storyVersion, status } = await queries.getStoryStatus();

  console.log(
    `Story status: "${storyTitle}" version ${storyVersion}, state ${State[status]}.`,
  );
  console.log("Letting it play for five seconds...");
  await sleep(5000);

  const stopped = events.waitFor("story.stopped", { timeoutMs: TIMEOUT_MS });

  await requests.stopStory();
  console.log("Requested the player to stop the story, waiting...");
  await stopped;
  console.log("The player stopped the story. Done.");
};

const run = async () => {
  const options = readOptions();

  if (options === null) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }

  const { connection, target } = options;
  const gateway = await GatewayClient.connect(connection);

  console.log(`Connected to the gateway at ${connection.host}.`);

  try {
    const screen = await gateway.screen(target);
    const firstStory = await pickStory(screen);
    const storyUuid = options.storyUuid ?? firstStory;

    if (!storyUuid) {
      console.log("Nothing to start.");
      return;
    }

    await stopRunningStory(screen);
    await playStory(screen, storyUuid);
  } finally {
    await gateway.close();
  }
};

await run();
