// Reports the minified + gzipped size of each public entry point with React and
// Zod treated as external peers, and enforces a size budget.
// Output is Markdown so CI can append it to the job summary.
import { build } from "esbuild";
import { gzipSync, brotliCompressSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { existsSync } from "node:fs";

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, "../dist");

/**
 * Budgets in bytes (min + gzip). Keep these honest; raise them deliberately.
 * Raised for 0.4.0 (model-loop helpers, new blocks and chart types). These
 * measure a whole entry; apps that tree-shake pay only for what they import.
 */
const entries = [
  { name: "blockquilt (everything)", file: "index.js", budget: 24 * 1024 },
  { name: "blockquilt/schema (server)", file: "schema.js", budget: 11 * 1024 },
];

const rows = [];
let failed = false;

for (const entry of entries) {
  const path = resolve(dist, entry.file);
  if (!existsSync(path)) {
    console.error(`Missing ${path}. Run the build first.`);
    process.exit(1);
  }
  const result = await build({
    entryPoints: [path],
    bundle: true,
    minify: true,
    write: false,
    format: "esm",
    platform: "browser",
    external: ["react", "react-dom", "react/jsx-runtime", "zod"],
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "silent",
  });
  const code = result.outputFiles[0].contents;
  const gzip = gzipSync(code, { level: 9 }).length;
  const brotli = brotliCompressSync(code).length;
  const ok = gzip <= entry.budget;
  if (!ok) failed = true;
  rows.push(
    `| ${entry.name} | ${kb(code.length)} | **${kb(gzip)}** | ${kb(brotli)} | ${kb(entry.budget)} ${ok ? "✅" : "❌"} |`,
  );
}

console.log(
  [
    "### Bundle size",
    "",
    "Measured with esbuild (minified, tree-shaken) and React + Zod external.",
    "",
    "| Entry | Minified | Min + gzip | Min + brotli | Budget (gzip) |",
    "| --- | --- | --- | --- | --- |",
    ...rows,
  ].join("\n"),
);

if (failed) {
  console.error("\nBundle size budget exceeded.");
  process.exit(1);
}

function kb(bytes) {
  return `${(bytes / 1024).toFixed(2)} kB`;
}
