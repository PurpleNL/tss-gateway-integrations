# TSS gateway SDK for TypeScript

Client SDK for the TSS gateway. A `GatewayClient` holds one connection to a gateway, and hands out a screen object for every player you want to talk to.

Flow: client application > SDK > tss-gateway > tss-play.

> **In development.** The package is not published yet.

It is plain JavaScript and runs on Node 22.12 or newer, Bun and Deno, from both `import` and `require`. It does not run in a browser, which cannot open an AMQP connection.

## Connecting

```ts
import { GatewayClient } from "@purplenl/tss-gateway-sdk";

const gateway = await GatewayClient.connect({
  host: "gateway host",
  username: "username",
  password: "password",
  clientId: "my-app",
});

const screen = await gateway.screen({
  locationUuid: "location uuid",
  setupUuid: "setup uuid",
  screenId: 0,
});

await gateway.close();
```

Create one client and keep it. Every screen shares its connection.

The [example integration](examples/README.md) is a complete application that lists the stories of a player, starts one and stops it again.

A client can also be constructed directly. `ensureConnection` connects on the first call, does nothing once connected, and tries again on the next call after a failed attempt:

```ts
const gateway = new GatewayClient(options);

await gateway.ensureConnection();
```

## Requests

Requests tell a player to do something:

```ts
await screen.requests.startStory("story uuid");
await screen.requests.changeScene({ sceneIndex: 2 });
await screen.requests.playAsset({ integrationId: "intro-video" });
```

A request resolves once the gateway accepted it, not once the player did it. Wait for an event to know that. Start waiting before you send the request, or you can miss it:

```ts
const started = screen.events.waitFor("story.started", { timeoutMs: 30_000 });

await screen.requests.startStory("story uuid");
await started;
```

A request goes to one screen. With `scope` it goes to every screen of the setup or the location:

```ts
await screen.requests.stopStory({ scope: "setup" });
```

## Events

Events are what a player reports by itself:

```ts
const stop = screen.events.on("scene.changed", ({ sceneIndex }) => {
  console.log(`Now at scene ${sceneIndex}`);
});

stop();
```

`waitFor` takes a `where` to pick the event, and throws a `GatewayTimeoutError` when it does not arrive within `timeoutMs`, 5 seconds by default.

## Queries

Queries ask a player for something:

```ts
const { status } = await screen.queries.getStoryStatus();
const { stories } = await screen.queries.getAvailableStories({ limit: 20 });
```

A query throws a `GatewayError` with a `code` when the player answers with an error, and a `GatewayTimeoutError` when there is no answer within `timeoutMs`, 15 seconds by default.

## Finding screens

Every running player sends a heartbeat. Listen to them to find out which screens there are:

```ts
const stop = await gateway.onHeartbeat(
  ({ locationUuid, setupUuid, screenId }) => {
    console.log(`${locationUuid} ${setupUuid} ${screenId} is running`);
  },
);
```

## Recovery

Once connected, a dropped connection recovers itself, with a growing delay between attempts and for every screen you asked for. Requests, queries and `screen` fail during the outage, and work again after recovery. Events published during the outage are not received.

## Options

| Option                                            | Default                      |                                                                                                                                      |
| ------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `host`                                            | `localhost`                  |                                                                                                                                      |
| `port`                                            | `5672`, or `5671` with `tls` |                                                                                                                                      |
| `username`, `password`                            | required                     |                                                                                                                                      |
| `clientId`                                        | required                     | Names your application in every routing key. Letters, digits and dashes only.                                                        |
| `tls`                                             | `false`                      |                                                                                                                                      |
| `enableRequests`, `enableEvents`, `enableQueries` | `true`                       | Turn off what you do not use. A disabled sub-client throws when accessed.                                                            |
| `onDiagnosticMessage`                             | none                         | Receives readable messages about things the client survives, such as the connection dropping and recovering. Wire it to your logger. |

## Developing

You need Bun 1.5 or newer. The message types are generated from [`protos/`](../../protos/) and are not committed.

```sh
bun install
bun run generate
bun run typecheck
bun run lint
bun run format
```

The tests need a RabbitMQ. Set `TEST_AMQP_HOST` and `TEST_AMQP_PORT` when it is not on `127.0.0.1:5672`:

```sh
docker run --rm -p 5672:5672 rabbitmq:4-alpine
bun run test
```

The tests run on Bun. `bun run build` followed by `bun run smoke` runs the built package on Node.
