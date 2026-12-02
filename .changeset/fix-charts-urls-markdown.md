---
"blockquilt": patch
---

Chart, URL and markdown fixes:

- Pie slice colors now match the legend when a value is zero.
- An all-zero pie draws an empty outline and says so in its summary.
- Repeated labels in a chart get a suffix ("Other (2)") instead of hiding values.
- Chart values must be within ±`Number.MAX_SAFE_INTEGER`, so the axes can always be computed.
- `isSafeUrl` and `sanitizeUrl` reject sloppy forms browsers would silently rewrite: `https:evil.com`, `https:/evil.com`, `https:\\evil.com`, and an empty `mailto:`.
- Markdown links keep parentheses in URLs (Wikipedia-style).
- `2 * 3 * 4` is no longer italicized.
