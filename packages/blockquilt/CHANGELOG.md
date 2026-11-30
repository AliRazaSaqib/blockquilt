# blockquilt

## 0.1.0

Initial release.

- Strict Zod schema (`version: "1"`) with 10 blocks: `text`, `card`, `table`, `list`, `form`, `chart` (bar, line, pie), `alert`, `button`, `stats`, `tabs`
- `<BlockQuilt />` renderer with per-block validation, error boundaries, a configurable fallback and `onError`
- Security: structural input guard, URL allow-list, length/size/depth caps, prop stripping, bidi-character removal, and no HTML rendering anywhere
- Accessibility: semantic markup, keyboard-first forms and tabs, chart text alternatives and data tables, polite streaming announcements; axe-tested
- Streaming: tolerant partial-JSON parser and `useBlockQuiltStream()` for strings, `ReadableStream`s and async iterables
- Custom blocks via `defineBlock()` and `createRegistry()`; per-type component overrides
- `parseBlocks()`, `getJsonSchema()` and `blockquiltSystemPrompt` in the server-safe `blockquilt/schema` entry
- Tailwind v4 `theme.css` (tokens + `@source`) and plain `tokens.css` for Tailwind v3
