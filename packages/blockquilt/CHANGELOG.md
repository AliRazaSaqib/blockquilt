# blockquilt

## 0.3.0

### Minor Changes

- [#31](https://github.com/AliRazaSaqib/blockquilt/pull/31) [`3d58a06`](https://github.com/AliRazaSaqib/blockquilt/commit/3d58a068270522816dfa72974ccd6e0558c48f37) Thanks [@AliRazaSaqib](https://github.com/AliRazaSaqib)! - New helpers that feed the generated UI back into the conversation:
  
  - `toModelMessage(action)` describes a button click or form submit in plain words, ready to send to the model as the next user message.
  - `formatIssuesForModel(error | errors)` turns validation errors into a short correction request for a validate-and-retry loop.
  
  `BlockQuiltAction` has a new optional `label`: the button's text, or the form's title.

- [#34](https://github.com/AliRazaSaqib/blockquilt/pull/34) [`7037c69`](https://github.com/AliRazaSaqib/blockquilt/commit/7037c69de95b466b3b41e49a0cb331a0dc24f14c) Thanks [@AliRazaSaqib](https://github.com/AliRazaSaqib)! - Four new blocks:
  
  - **`code`**: source code shown as plain text with a copy button. Never executed or highlighted.
  - **`image`**: an https image with required alt text. Images only load from hosts listed in the new `<BlockQuilt imageHosts>` prop (patterns like `"*.example.com"`, or a function). Other hosts show the alt text instead, so a prompt-injected model can't leak data through image URLs.
  - **`progress`**: labelled progress bars toward goals, as accessible `role="progressbar"` elements.
  - **`keyvalue`**: labelled facts (order details, specs, profiles) as a description list.
  
  All four are in the system prompt, the JSON Schema and the docs.

### Patch Changes

- [#29](https://github.com/AliRazaSaqib/blockquilt/pull/29) [`0804b94`](https://github.com/AliRazaSaqib/blockquilt/commit/0804b943850ec723ee1ec5e7bd687fd18bb5ac1d) Thanks [@AliRazaSaqib](https://github.com/AliRazaSaqib)! - Chart, URL and markdown fixes:
  
  - Pie slice colors now match the legend when a value is zero.
  - An all-zero pie draws an empty outline and says so in its summary.
  - Repeated labels in a chart get a suffix ("Other (2)") instead of hiding values.
  - Chart values must be within ±`Number.MAX_SAFE_INTEGER`, so the axes can always be computed.
  - `isSafeUrl` and `sanitizeUrl` reject sloppy forms browsers would silently rewrite: `https:evil.com`, `https:/evil.com`, `https:\\evil.com`, and an empty `mailto:`.
  - Markdown links keep parentheses in URLs (Wikipedia-style).
  - `2 * 3 * 4` is no longer italicized.

- [#27](https://github.com/AliRazaSaqib/blockquilt/pull/27) [`bb36f2c`](https://github.com/AliRazaSaqib/blockquilt/commit/bb36f2cc49f3ee6cb406fa41b27aba87a56b02e9) Thanks [@AliRazaSaqib](https://github.com/AliRazaSaqib)! - Renderer and input guard fixes:
  
  - Finished blocks no longer re-validate and re-render on every streamed token. Each block is guarded once and cached by identity, and unchanged blocks are skipped.
  - The same object can appear more than once in a document (for example one chart point in two series). Only real cycles are rejected as circular.
  - Oversized arrays and objects are rejected before they are walked.
  - Model-chosen keys never resolve to `Object.prototype` members. A table column `toString` or a form field `toString` now works. `constructor` and `prototype` are rejected as identifiers and as custom block types.
  - Forms reject impossible dates such as `2024-02-31`, mark an invalid radio group with `aria-invalid`, and send a double-clicked submit only once.

- [#28](https://github.com/AliRazaSaqib/blockquilt/pull/28) [`651fe84`](https://github.com/AliRazaSaqib/blockquilt/commit/651fe844b5ffd289844708650be9845e52d6bbe5) Thanks [@AliRazaSaqib](https://github.com/AliRazaSaqib)! - Streaming fixes:
  
  - Prose with brackets before the JSON (`see [1]: ```json {...`) no longer hides the real document.
  - A syntax error partway through a stream keeps the blocks finished before it.
  - Out-of-range numbers such as `1e400` no longer fail the stream; like `JSON.parse`, they become `Infinity` and the input guard removes them.
  - `useBlockQuiltStream` cancels the stream on unmount, accepts an `AbortSignal` (`signal`) to stop it, and caps stream size with `maxInputLength` (default 512,000 characters).
  - Updates are batched to one per animation frame.
  - A new source never shows the previous stream's text.
  - A string source with invalid JSON is reported as complete.
  - `parsePartialJson` drops own `__proto__` keys.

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
