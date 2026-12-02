import { LIMITS } from "../schema/limits";

/** The only URL protocols blockquilt will ever render as a link. */
export const ALLOWED_URL_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:", "mailto:"]);

// eslint-disable-next-line no-control-regex -- rejecting control characters is the point.
const WHITESPACE_OR_CONTROL = /[\s\u0000-\u001F\u007F]/;

/**
 * Returns true only for absolute http(s) or mailto URLs that are safe to put
 * in an `href`. Rejects:
 * - `javascript:`, `data:`, `vbscript:`, `file:` and every other protocol
 * - relative and protocol-relative URLs (`/x`, `//evil.com`)
 * - URLs containing whitespace or control characters (`java\tscript:`)
 * - URLs with embedded credentials (`https://bank.com@evil.com`), a classic
 *   phishing trick that makes the visible host misleading
 */
export function isSafeUrl(value: unknown): value is string {
  return sanitizeUrl(value) !== undefined;
}

/**
 * Returns the URL if it is safe, otherwise `undefined`.
 *
 * Also rejects sloppy forms that browsers would silently "fix", such as
 * `https:evil.com`, `https:/evil.com` or `https:\\evil.com`, and an empty
 * `mailto:`, so what is rendered is exactly what was checked.
 */
export function sanitizeUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  if (value.length === 0 || value.length > LIMITS.maxUrlLength) return undefined;
  if (WHITESPACE_OR_CONTROL.test(value)) return undefined;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }

  if (!ALLOWED_URL_PROTOCOLS.has(url.protocol)) return undefined;
  if (url.username !== "" || url.password !== "") return undefined;
  if (url.protocol === "mailto:") return url.pathname === "" ? undefined : value;
  if (url.hostname === "") return undefined;
  // Require the explicit "scheme://" form for http(s).
  if (!value.toLowerCase().startsWith(`${url.protocol}//`)) return undefined;
  return value;
}
