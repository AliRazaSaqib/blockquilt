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
  if (typeof value !== "string") return false;
  if (value.length === 0 || value.length > LIMITS.maxUrlLength) return false;
  if (WHITESPACE_OR_CONTROL.test(value)) return false;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }

  if (!ALLOWED_URL_PROTOCOLS.has(url.protocol)) return false;
  if (url.username !== "" || url.password !== "") return false;
  if (url.protocol !== "mailto:" && url.hostname === "") return false;
  return true;
}

/** Returns the URL if it is safe, otherwise `undefined`. */
export function sanitizeUrl(value: unknown): string | undefined {
  return isSafeUrl(value) ? value : undefined;
}
