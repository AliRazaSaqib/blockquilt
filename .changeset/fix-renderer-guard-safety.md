---
"blockquilt": patch
---

Renderer and input guard fixes:

- Finished blocks no longer re-validate and re-render on every streamed token. Each block is guarded once and cached by identity, and unchanged blocks are skipped.
- The same object can appear more than once in a document (for example one chart point in two series). Only real cycles are rejected as circular.
- Oversized arrays and objects are rejected before they are walked.
- Model-chosen keys never resolve to `Object.prototype` members. A table column `toString` or a form field `toString` now works. `constructor` and `prototype` are rejected as identifiers and as custom block types.
- Forms reject impossible dates such as `2024-02-31`, mark an invalid radio group with `aria-invalid`, and send a double-clicked submit only once.
