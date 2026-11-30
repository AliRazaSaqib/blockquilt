---
"blockquilt": minor
---

Add a `timeline` block: a vertical, chronological list of dated events with an optional `done` / `current` / `upcoming` status. It renders as a named `<ol>`, wraps ISO dates in `<time>`, marks the current event with `aria-current="step"` and spells out each status as text. Also exported as `BlockTimeline`, and included in `blockquiltSystemPrompt` and `getJsonSchema()`.
