const recoveringError = () =>
  new Error(
    "The gateway connection is down and recovering. Try again once it is back.",
  );

export { recoveringError };
