---
"blockquilt": patch
---

Streaming fixes:

- Prose with brackets before the JSON (`see [1]: ```json {...`) no longer hides the real document.
- A syntax error partway through a stream keeps the blocks finished before it.
- Out-of-range numbers such as `1e400` no longer fail the stream; like `JSON.parse`, they become `Infinity` and the input guard removes them.
- `useBlockQuiltStream` cancels the stream on unmount, accepts an `AbortSignal` (`signal`) to stop it, and caps stream size with `maxInputLength` (default 512,000 characters).
- Updates are batched to one per animation frame.
- A new source never shows the previous stream's text.
- A string source with invalid JSON is reported as complete.
- `parsePartialJson` drops own `__proto__` keys.
