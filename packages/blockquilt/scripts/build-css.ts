// Generates dist/theme.css (Tailwind v4) and dist/tokens.css (plain CSS
// variables, for Tailwind v3 or no Tailwind) from src/theme/tokens.ts.
// Runs with Node's built-in TypeScript type stripping (Node >= 22.18).
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  colorTokenNames,
  darkTokens,
  lightTokens,
  shapeTokens,
  type ColorTokens,
} from "../src/theme/tokens.ts";

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, "../dist");
mkdirSync(dist, { recursive: true });

const header = "/* blockquilt design tokens. Generated from src/theme/tokens.ts. */";

const vars = (tokens: ColorTokens, indent: string) =>
  colorTokenNames.map((name) => `${indent}--bq-${name}: ${tokens[name]};`).join("\n");

const shapeVars = (indent: string) =>
  Object.entries(shapeTokens)
    .map(([name, value]) => `${indent}--bq-${name}: ${value};`)
    .join("\n");

// Tailwind v4: register utilities (bg-bq-surface, rounded-bq, ...) that read
// the runtime CSS variables, scan blockquilt's compiled JS for class names,
// and switch to dark tokens using *your* `dark` variant (media or class).
const themeCss = `${header}
/* Usage (Tailwind v4):  @import "tailwindcss";  @import "blockquilt/theme.css"; */

@source "./index.js";

@theme inline {
${colorTokenNames.map((name) => `  --color-bq-${name}: var(--bq-${name});`).join("\n")}
  --radius-bq: var(--bq-radius);
  --radius-bq-sm: var(--bq-radius-sm);
}

:root {
${shapeVars("  ")}
${vars(lightTokens, "  ")}

  @variant dark {
${vars(darkTokens, "    ")}
  }
}
`;

// Plain CSS: light tokens on :root, dark tokens behind a .dark class or
// [data-theme="dark"] attribute (the most common strategies).
const tokensCss = `${header}
/* Usage (Tailwind v3 or no Tailwind): import "blockquilt/tokens.css"; */

:root {
${shapeVars("  ")}
${vars(lightTokens, "  ")}
}

.dark,
[data-theme="dark"] {
${vars(darkTokens, "  ")}
}
`;

writeFileSync(resolve(dist, "theme.css"), themeCss);
writeFileSync(resolve(dist, "tokens.css"), tokensCss);
console.log("CSS  dist/theme.css, dist/tokens.css");
