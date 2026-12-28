import { rm } from "node:fs/promises";

const OUT_DIR = "dist";

const build = async () => {
  await rm(OUT_DIR, { recursive: true, force: true });

  const { outputs } = await Bun.build({
    entrypoints: ["src/index.ts"],
    outdir: OUT_DIR,
    target: "node",
    packages: "external",
    tsconfig: "tsconfig.build.json",
    dts: true,
  });

  for (const { path } of outputs) {
    console.log(`Built ${path}`);
  }
};

await build();
