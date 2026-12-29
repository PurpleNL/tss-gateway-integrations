# Example integration

A small console application that starts and stops a story on a player:

1. Connect to the gateway.
2. Query the stories on the player and list them.
3. Stop the story that is running, if there is one, and wait until the player is ready for another.
4. Request the player to start a story, and wait for the `story.started` event.
5. Query the story status while it plays.
6. Request the player to stop the story, and wait for the `story.stopped` event.

> **This controls a real player.** A story that is playing on the screen is stopped, and not started again.

## Prerequisites

- [Bun](https://bun.sh) 1.5 or newer.
- Access to a TSS gateway: a host, a username and password, and the location and setup uuids of the player. These are provided by TSC.
- A running player with at least one story on it.

## Running

From `sdk/typescript`, once:

```sh
bun install
bun run generate
```

Then:

```sh
export GATEWAY_PASSWORD="your password"

bun examples/start-story.ts --host <gateway host> --user <username> --location <location uuid> --setup <setup uuid>
```

Optional arguments:

- `--port`: port of the gateway, `5672` by default.
- `--screen`: screen id of the player, `0` by default.
- `--story`: uuid of the story to start, the first story of the player by default.

To use it in a project of your own, copy [`start-story.ts`](start-story.ts) and install `@purplenl/tss-gateway-sdk` once it is published.

## What you should see

```
Connected to the gateway at 10.0.0.5.
The player has 2 stories:
  Demo Story (READY)
  Another Story (READY)
Requested the player to start story 2f1c7a52-8c0e-4b0e-9a55-0d5c3b7e6a11, waiting...
The player started the story.
Story status: "Demo Story" version 3, state RUNNING.
Letting it play for five seconds...
Requested the player to stop the story, waiting...
The player stopped the story. Done.
```

When a story was already running, there is one more line before the start:

```
"Demo Story" is already running, waiting for it to stop...
```

## When it fails

| Error                                                     | Usual cause                                                                                  |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `GatewayTimeoutError: The player did not answer ...`      | The player is not running, or the location, setup or screen is not the one of the player.    |
| `GatewayTimeoutError: No story.started event arrived ...` | The story is not ready to start. Its status is in the list, pick another one with `--story`. |
| `ACCESS_REFUSED`                                          | The username or password is wrong.                                                           |
| `ECONNREFUSED`, `ENOTFOUND` or `ETIMEDOUT`                | The host or port is wrong, or the gateway cannot be reached from your network.               |
