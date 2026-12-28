# TSS gateway SDK for TypeScript

Client SDK for the TSS gateway. A `GatewayClient` holds one connection to a gateway, and hands out a screen object for every player you want to talk to.

Flow: client application > SDK > tss-gateway > tss-play.

> **In development.** Connecting, recovering and addressing screens work. The requests, events and queries themselves are not there yet, and the package is not published.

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

A client can also be constructed directly. `ensureConnection` connects on the first call, does nothing once connected, and tries again on the next call after a failed attempt:

```ts
const gateway = new GatewayClient(options);

await gateway.ensureConnection();
```

## Recovery

Once connected, a dropped connection recovers itself, with a growing delay between attempts and for every screen you asked for. Calling `screen` during the outage fails, and works again after recovery. Events published during the outage are not received.

## Options

| Option                                            | Default                      |                                                                                                                                      |
| ------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `host`                                            | `localhost`                  |                                                                                                                                      |
| `port`                                            | `5672`, or `5671` with `tls` |                                                                                                                                      |
| `username`, `password`                            | required                     |                                                                                                                                      |
| `clientId`                                        | required                     | Names your application in every routing key. Letters, digits and dashes only.                                                        |
| `tls`                                             | `false`                      |                                                                                                                                      |
| `enableRequests`, `enableEvents`, `enableQueries` | `true`                       | Turn off what you do not use. A disabled sub-client throws when accessed.                                                            |
| `onDiagnostic`                                    | none                         | Receives readable messages about things the client survives, such as the connection dropping and recovering. Wire it to your logger. |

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
