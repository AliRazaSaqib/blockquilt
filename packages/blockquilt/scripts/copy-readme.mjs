// Copies the repository README and LICENSE into the package before `npm pack`
// so the npm page shows the same docs as GitHub.
import { copyFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(here, "..");
const repoRoot = resolve(pkgRoot, "../..");

for (const file of ["README.md", "LICENSE"]) {
  const source = resolve(repoRoot, file);
  if (existsSync(source)) copyFileSync(source, resolve(pkgRoot, file));
}
