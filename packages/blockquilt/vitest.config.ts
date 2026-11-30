import { defineConfig } from "vitest/config";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./test/setup.ts"],
    include: ["test/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/index.ts", "src/schema-entry.ts", "src/**/types.ts"],
      reporter: ["text", "json-summary", "lcov"],
      thresholds: { lines: 85, functions: 85, statements: 85, branches: 80 },
    },
  },
});
