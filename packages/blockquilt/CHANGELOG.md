# blockquilt

## 0.2.0

### Minor Changes

- [#18](https://github.com/AliRazaSaqib/blockquilt/pull/18) [`9eeca43`](https://github.com/AliRazaSaqib/blockquilt/commit/9eeca43450e501df1d6acca82fc5b9a92e62afbe) Thanks [@AliRazaSaqib](https://github.com/AliRazaSaqib)! - Add a `timeline` block: a vertical, chronological list of dated events with an optional `done` / `current` / `upcoming` status. It renders as a named `<ol>`, wraps ISO dates in `<time>`, marks the current event with `aria-current="step"` and spells out each status as text. Also exported as `BlockTimeline`, and included in `blockquiltSystemPrompt` and `getJsonSchema()`.

### Patch Changes

- [#23](https://github.com/AliRazaSaqib/blockquilt/pull/23) [`e37899c`](https://github.com/AliRazaSaqib/blockquilt/commit/e37899c4bb1abd3a7bc62e6b8c7fd29e4a5b2a2b) Thanks [@AliRazaSaqib](https://github.com/AliRazaSaqib)! - Fix broken links and images in the npm README: relative links such as Docs and Starter template now point to the GitHub repository, and the bundle-size badge no longer shows "rate limited".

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
