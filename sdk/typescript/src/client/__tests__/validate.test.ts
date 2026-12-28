import { expect, test } from "bun:test";
import { resolveOptions, validateTarget } from "../validate.js";

const required = { username: "user", password: "pass", clientId: "my-app" };
const target = { locationUuid: "location", setupUuid: "setup", screenId: 0 };

test("fills in the defaults", () => {
  const options = resolveOptions(required);

  expect(options).toMatchObject({
    ...required,
    host: "localhost",
    port: 5672,
    tls: false,
    enableRequests: true,
    enableEvents: true,
    enableQueries: true,
  });
});

test("moves to the TLS port unless a port was given", () => {
  expect(resolveOptions({ ...required, tls: true })).toMatchObject({
    port: 5671,
  });
  expect(resolveOptions({ ...required, tls: true, port: 1 })).toMatchObject({
    port: 1,
  });
});

test.each(["host", "username", "password", "clientId"])(
  "names a missing %s",
  (name) => {
    expect(() => resolveOptions({ ...required, [name]: "" })).toThrow(
      `${name} is required.`,
    );
  },
);

test.each(["my.app", "my app", "*", "#"])(
  "refuses %p as a clientId",
  (clientId) => {
    expect(() => resolveOptions({ ...required, clientId })).toThrow(
      "clientId may only contain",
    );
  },
);

test("accepts the first screen, 0", () => {
  expect(() => validateTarget(target)).not.toThrow();
});

test("refuses a target that would reach other screens", () => {
  expect(() => validateTarget({ ...target, locationUuid: "*" })).toThrow(
    "locationUuid may only contain",
  );
  expect(() => validateTarget({ ...target, setupUuid: "a.b" })).toThrow(
    "setupUuid may only contain",
  );
});

test.each([-1, 1.5, Number.NaN])("refuses %p as a screenId", (screenId) => {
  expect(() => validateTarget({ ...target, screenId })).toThrow(
    "screenId must",
  );
});
