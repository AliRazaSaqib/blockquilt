/**
 * True in production builds. Bundlers (Next.js, Vite, webpack, esbuild)
 * statically replace `process.env.NODE_ENV`; in an unbundled browser context
 * where `process` does not exist, the lookup throws and we treat it as
 * development.
 */
export function isProduction(): boolean {
  try {
    return process.env.NODE_ENV === "production";
  } catch {
    return false;
  }
}
