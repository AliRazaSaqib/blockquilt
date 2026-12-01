// Copies the repository README and LICENSE into the package before `npm pack`
// so the npm page shows the same docs as GitHub.
//
// npm resolves relative links against the package directory (packages/blockquilt),
// so `./docs` would point at a path that does not exist. Relative links and images
// are rewritten to absolute GitHub URLs on the way in.
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, extname, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = resolve(here, "..");
const repoRoot = resolve(pkgRoot, "../..");

const REPO = "AliRazaSaqib/blockquilt";
const BRANCH = "main";
const IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp"]);

/** Turns a repo-relative path (e.g. `./docs/theming.md#tokens`) into an absolute URL. */
export function absolutize(relative) {
  const path = relative.replace(/^\.\//, "");
  const file = path.split("#")[0];
  if (IMAGE_EXT.has(extname(file).toLowerCase())) {
    return `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${path}`;
  }
  // Paths without an extension are directories; LICENSE is the one extensionless file.
  const kind = extname(file) || file === "LICENSE" ? "blob" : "tree";
  return `https://github.com/${REPO}/${kind}/${BRANCH}/${path}`;
}

export function rewriteLinks(markdown) {
  return markdown
    .replace(/\]\((\.\/[^)\s]*)\)/g, (_, path) => `](${absolutize(path)})`)
    .replace(/\b(src|href)="(\.\/[^"]*)"/g, (_, attr, path) => `${attr}="${absolutize(path)}"`);
}

const readme = resolve(repoRoot, "README.md");
if (existsSync(readme)) {
  writeFileSync(resolve(pkgRoot, "README.md"), rewriteLinks(readFileSync(readme, "utf8")));
}

const license = resolve(repoRoot, "LICENSE");
if (existsSync(license)) copyFileSync(license, resolve(pkgRoot, "LICENSE"));
