const waitUntil = async (what: string, isTrue: () => boolean) => {
  const deadline = Date.now() + 4_000;

  while (!isTrue()) {
    if (Date.now() > deadline) {
      throw new Error(`Timed out waiting until ${what}`);
    }

    await Bun.sleep(10);
  }
};

export { waitUntil };
