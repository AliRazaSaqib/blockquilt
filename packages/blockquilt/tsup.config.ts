import { defineConfig } from "tsup";

const shared = {
  format: ["esm", "cjs"] as ("esm" | "cjs")[],
  dts: true,
  sourcemap: true,
  target: "es2020",
  // esbuild already tree-shakes; tsup's extra rollup pass would strip the
  // "use client" banner below.
  treeshake: false,
  splitting: false,
  external: ["react", "react-dom", "react/jsx-runtime", "zod"],
};

export default defineConfig([
  {
    ...shared,
    // The React entry is marked as a client module so it works out of the box
    // in Next.js App Router / React Server Components.
    entry: { index: "src/index.ts" },
    clean: true,
    banner: { js: '"use client";' },
  },
  {
    ...shared,
    // Server-safe entry: schemas, parsing, prompt + JSON Schema helpers.
    // No React, no "use client", usable in route handlers and edge functions.
    entry: { schema: "src/schema-entry.ts" },
    clean: false,
  },
]);
