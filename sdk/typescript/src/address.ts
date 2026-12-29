import type { RequestScope, ScreenTarget } from "./types.js";

const addressOf = (
  { locationUuid, setupUuid, screenId }: ScreenTarget,
  scope: RequestScope = "screen",
) => {
  const addresses = {
    location: locationUuid,
    setup: `${locationUuid}.${setupUuid}`,
    screen: `${locationUuid}.${setupUuid}.${screenId}`,
  };

  return addresses[scope];
};

export { addressOf };
