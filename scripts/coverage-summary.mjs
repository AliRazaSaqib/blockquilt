// Prints a Markdown coverage table from a Vitest/Istanbul json-summary file.
// Usage: node scripts/coverage-summary.mjs path/to/coverage-summary.json
import { readFileSync, existsSync } from "node:fs";

const file = process.argv[2];
if (!file || !existsSync(file)) {
  console.log("Coverage summary not found.");
  process.exit(0);
}

const { total } = JSON.parse(readFileSync(file, "utf8"));
const rows = ["lines", "statements", "functions", "branches"].map(
  (key) => `| ${key} | ${total[key].pct}% | ${total[key].covered}/${total[key].total} |`,
);

console.log(
  [
    "### Coverage (blockquilt core)",
    "",
    "| Metric | % | Covered |",
    "| --- | --- | --- |",
    ...rows,
  ].join("\n"),
);
