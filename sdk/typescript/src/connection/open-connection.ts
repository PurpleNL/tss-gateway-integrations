import { connect } from "amqplib";
import type { ResolvedOptions } from "../types.js";
import type { Setup } from "./types.js";

const HEARTBEAT_SECONDS = 30;
const CONNECT_TIMEOUT_MS = 30_000;

// `setup` runs on the first connection and again on every recovered one.
const openConnection = async (options: ResolvedOptions, setup: Setup) => {
  const { host, port, username, password, clientId, tls, onDiagnosticMessage } =
    options;
  let connectedBefore = false;

  const connection = await connect(
    {
      protocol: tls ? "amqps" : "amqp",
      hostname: host,
      port,
      username,
      password,
      heartbeat: HEARTBEAT_SECONDS,
    },
    {
      timeout: CONNECT_TIMEOUT_MS,
      clientProperties: { connection_name: clientId },
      recovery: {
        initialMaxRetries: 0,
        setup,
        waitForConnect: false,
      },
    },
  );

  // Without a listener, an "error" event ends the process.
  connection.on("error", () => {});

  connection.on("connect", () => {
    if (connectedBefore) {
      onDiagnosticMessage("Gateway connection recovered.");
    }

    connectedBefore = true;
  });

  connection.on("disconnect", ({ message }) => {
    onDiagnosticMessage(`Gateway connection lost: ${message}`);
  });

  connection.on("connect-failed", ({ message }) => {
    if (connectedBefore) {
      onDiagnosticMessage(
        `Gateway connection recovery failed, retrying: ${message}`,
      );
    }
  });

  await connection.waitForConnect();

  return connection;
};

export { openConnection };
