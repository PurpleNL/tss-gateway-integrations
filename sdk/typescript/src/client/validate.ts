import type {
  GatewayClientOptions,
  ResolvedOptions,
  ScreenTarget,
} from "../types.js";

const DEFAULT_PORT = 5672;
const DEFAULT_TLS_PORT = 5671;

// These values become routing key segments, where ".", "*" and "#" have a meaning.
const SEGMENT_PATTERN = /^[A-Za-z0-9-]+$/;

const requireValue = (name: string, value: string | undefined) => {
  if (!value) {
    throw new Error(`${name} is required.`);
  }
};

const requireSegment = (name: string, value: string | undefined) => {
  requireValue(name, value);

  if (!SEGMENT_PATTERN.test(value ?? "")) {
    throw new Error(
      `${name} may only contain letters, digits and dashes, got "${value}".`,
    );
  }
};

const resolveOptions = (options: GatewayClientOptions): ResolvedOptions => {
  const { tls = false } = options;
  const defaultPort = tls ? DEFAULT_TLS_PORT : DEFAULT_PORT;

  const {
    host = "localhost",
    port = defaultPort,
    username,
    password,
    clientId,
    enableRequests = true,
    enableEvents = true,
    enableQueries = true,
    onDiagnosticMessage = () => {},
  } = options;

  requireValue("host", host);
  requireValue("username", username);
  requireValue("password", password);
  requireSegment("clientId", clientId);

  return {
    host,
    port,
    username,
    password,
    clientId,
    tls,
    enableRequests,
    enableEvents,
    enableQueries,
    onDiagnosticMessage,
  };
};

const validateTarget = ({
  locationUuid,
  setupUuid,
  screenId,
}: ScreenTarget) => {
  requireSegment("locationUuid", locationUuid);
  requireSegment("setupUuid", setupUuid);

  if (!Number.isInteger(screenId) || screenId < 0) {
    throw new Error(
      `screenId must be a whole number from 0 up, got ${screenId}.`,
    );
  }
};

export { resolveOptions, validateTarget };
