# Accessibility

blockquilt aims for WCAG 2.2 AA out of the box. Model output is often the main content of a chat app, so it has to work with screen readers, keyboards, zoom and high-contrast modes.

## How it's tested

- **axe-core** runs against every block (and the full renderer) in the unit tests (`test/components.test.tsx`, `test/form.test.tsx`, `test/renderer.test.tsx`). Any violation fails CI.
- **Contrast.** jsdom can't measure rendered contrast, so `test/theme.test.ts` checks every token pair directly: text pairs ≥ 4.5:1 and UI pairs (input borders, focus ring, chart colors) ≥ 3:1, in light and dark mode.
- **Keyboard behavior** is tested with Testing Library's `userEvent`: Tab order, Enter/Space on buttons, arrow/Home/End keys in tabs, and focus moving to the first invalid form field.
- **Real browser.** The demo is checked in Chrome for console errors and horizontal overflow at 390px width.

Automated tests catch a lot, but not everything. Manual testing with VoiceOver, NVDA and TalkBack is very welcome; please open issues with what you find.

## Per block

| Block      | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `text`     | Real `<h1>`–`<h6>` for headings (the model picks `level`, default 2) and `<p>` otherwise. Links say "(opens in a new tab)" to screen readers.                                                                                                                                                                                                                                                                                                       |
| `card`     | Titled cards are `<section aria-labelledby>`, so they appear as named regions; untitled cards are plain `<div>`s. Actions sit in a `<footer>`.                                                                                                                                                                                                                                                                                                      |
| `table`    | `<table>` with `<caption>`, `<th scope="col">` and empty-cell text ("No value"). Wrapped in a focusable, labelled region so keyboard users can scroll wide tables.                                                                                                                                                                                                                                                                                  |
| `list`     | Native `<ul>` / `<ol>`.                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `form`     | Every control has a `<label>`. Help and error text are linked with `aria-describedby`, and invalid fields get `aria-invalid`. Radio groups use `<fieldset>/<legend>`. Validation runs on submit (not while you type the first time), then live. A failed submit moves focus to the first invalid field and politely announces "2 fields need attention." Native inputs keep platform behavior: date pickers, number keypads and email autocomplete. |
| `chart`    | The SVG is a single `role="img"` named by the title and described by a text summary. The summary is generated if the model doesn't provide one ("Highest: Q4 at 1,210k"). A native `<details>` "Show data table" exposes the exact numbers. Line series alternate solid/dashed so color is never the only cue.                                                                                                                                      |
| `alert`    | `role="note"` with a visually hidden prefix ("Warning:") so meaning never depends on color. Alerts are not live regions; see Streaming below.                                                                                                                                                                                                                                                                                                       |
| `button`   | Native `<button type="button">`, minimum 36px tall, with a visible focus outline.                                                                                                                                                                                                                                                                                                                                                                   |
| `stats`    | A `<dl>` of metrics. Trend arrows are `aria-hidden` and replaced by text ("Increased: +12%").                                                                                                                                                                                                                                                                                                                                                       |
| `tabs`     | WAI-ARIA tabs pattern: `tablist`/`tab`/`tabpanel`, roving tabindex, arrow keys with wrap-around, Home/End, automatic activation. Inactive panels stay mounted, so form input isn't lost.                                                                                                                                                                                                                                                            |
| `timeline` | A native `<ol>` named by its visible title (`aria-labelledby`). ISO dates are wrapped in `<time datetime>`. The current event has `aria-current="step"`, and every status is also written out as text ("Completed", "Current", "Upcoming"), so the colored markers (which are `aria-hidden`) are never the only cue.                                                                                                                                |

## Across all blocks

- **Focus** uses `outline` (not box-shadow) so it stays visible in Windows forced-colors / high-contrast mode.
- **Motion.** Skeleton pulses only run with `motion-safe`.
- **Streaming.** The container is `aria-busy` while streaming, skeletons are hidden from assistive tech, and one polite status message announces completion. Announcing every token or every alert would make a chat unusable with a screen reader.
- **No layout traps.** Wide tables scroll inside their own region; long words break; nothing is fixed-position.
- **Zoom.** Sizes use rem, so text scales with user settings.

## Your responsibilities

- Give each response a container that screen readers can find, for example `<article aria-label="Assistant response">`.
- If your chat UI already announces new messages, pass `completionMessage={false}` to avoid double announcements.
- Custom components you register replace blockquilt's accessibility work; test them with axe too (`vitest-axe` works well).
