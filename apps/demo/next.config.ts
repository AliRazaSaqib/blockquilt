import type { NextConfig } from "next";

/**
 * A strict Content Security Policy as defense in depth. blockquilt never
 * injects HTML, but a CSP means that even a bug elsewhere could not load
 * third-party scripts or frame the app. Production only: Next.js dev mode
 * needs eval for fast refresh.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async headers() {
    const security = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];
    if (process.env.NODE_ENV === "production") {
      security.push({ key: "Content-Security-Policy", value: csp });
    }
    return [{ source: "/(.*)", headers: security }];
  },
};

export default nextConfig;
