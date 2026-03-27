import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "node20",
  dts: false,
  clean: true,
  shims: false,
  banner: {
    js: "#!/usr/bin/env node",
  },
});
