# Security model

This guide explains how each defense works and what your app is responsible for. The short version, with the threat model and the vulnerability reporting process, is in [SECURITY.md](../SECURITY.md).

## The core idea

Treat model output as **untrusted user input**. Prompt injection means anyone who can get text in front of the model (a web page, a document, an email, a tool result) can influence what it emits. blockquilt is built so that the worst a hostile payload can do is display unhelpful text inside a fixed set of well-behaved components.

## Defense in depth

Input passes through four layers before anything reaches the DOM:

```
model text ──► 1. size cap ──► 2. JSON.parse ──► 3. structural guard ──► 4. per-block Zod schema ──► React text nodes
```

1. **Size cap.** String input over 512 KB is rejected before parsing. Streams are capped at the same size: `useBlockQuiltStream` stops and cancels a longer stream (`maxInputLength`).
2. **Parsing.** `JSON.parse` for complete input. The streaming parser is linear time, depth-limited and never throws.
3. **Structural guard** (`guardInput`). An iterative deep copy that:
   - drops `__proto__`, `constructor` and `prototype` keys, and defines properties with `Object.defineProperty` so even a missed key can't trigger the prototype setter
   - drops functions, symbols, class instances, `undefined`, `NaN` and `Infinity`
   - rejects cycles, nesting deeper than 64 levels, and more than 50,000 values
4. **Schemas.** Each block is validated on its own with Zod:
   - unknown props are **stripped**, so `onClick`, `style`, `className`, `href` and `dangerouslySetInnerHTML` never reach a component
   - every string has a maximum length, and every array a maximum size
   - control and bidi-override characters are removed from all strings
   - identifiers (ids, action ids, field names, column keys) must match a safe character set
   - nesting depth (5) and total block count (200) are enforced by the renderer

Then, at render time:

- Everything is a React text node. There is no HTML parsing anywhere, and ESLint fails the build on `dangerouslySetInnerHTML`, `innerHTML`, `insertAdjacentHTML`, `eval` and `new Function`.
- Inline markdown is tokenized into React elements by a bounded, linear-time regular expression (no ReDoS). Links pass `isSafeUrl`: absolute `http:`, `https:` or `mailto:` only, no whitespace or control characters, no embedded credentials. Rejected links render as plain text. Allowed links get `target="_blank" rel="noopener noreferrer nofollow ugc"`.
- Inline styles come only from blockquilt itself (chart colors referencing theme variables).
- Each block renders inside an error boundary, so a crash in one block (for example in a custom component) can't take down the page.

## Actions are requests, not commands

Buttons and forms never do anything on their own. They call `onAction({ actionId, payload, source })`, and forms also call `onSubmit(formId, values)`. Your app decides what each `actionId` means:

```tsx
const handlers: Record<string, (payload?: Record<string, unknown>) => void> = {
  "download-report": () => downloadReport(),
  "choose-plan": (payload) => openCheckout(String(payload?.plan)),
};

<BlockQuilt
  blocks={blocks}
  onAction={({ actionId, payload }) => handlers[actionId]?.(payload)} // unknown ids do nothing
/>;
```

Recommendations:

- **Allow-list action ids.** Ignore anything you didn't define.
- **Validate payloads** (with Zod) before using them; the model chose those values.
- **Confirm destructive actions** with your own UI, not the model's.
- **Never** turn an action into a URL navigation, `eval`, or a privileged API call without checking the user's permissions server-side.
- Form values are validated against the model's field definitions, which only means they match what the _model_ asked for. Validate them again on your server.

## What blockquilt cannot protect against

- **Misleading content.** The model can write false or manipulative text ("Your account is locked, click Verify"). Visually, blockquilt makes all model content look like part of the assistant's message, never like your app's own chrome, but it can't judge truthfulness.
- **Phishing via allowed links.** An `https://` link can still go somewhere bad. Consider rendering link domains visibly or restricting domains in a custom `text` component.
- **Data exfiltration through your own actions.** If an action handler sends payload data somewhere, a prompt-injected model can put sensitive data into that payload. Treat payloads as untrusted.
- **Your custom blocks.** `defineBlock` schemas and components are your code. Keep their schemas strict and render strings as text.
- **Denial of wallet.** Rate-limit your model endpoint; blockquilt only limits rendering work.

## Testing

`packages/blockquilt/test/security.test.tsx` renders hostile payloads (script tags, `javascript:`/`data:`/`vbscript:` links, event-handler props, prototype pollution, 5,000-level nesting, 60,000-element arrays, 1 MB strings, bidi spoofing, invented `html`/`iframe`/`script` block types) and asserts DOM invariants after every render. A seeded fuzzer then applies 300 random hostile mutations to a valid document, plus 200 fully random values, checking the same invariants:

1. no `script`, `iframe`, `object`, `embed`, `img`, `style`, `link`, `meta` or `base` elements
2. no `on*` attributes
3. every `href` passes `isSafeUrl`
4. inline styles only contain blockquilt's chart variables
5. `Object.prototype` is untouched

You can watch the same checks run against the real DOM in the demo's [security playground](https://blockquilt.vercel.app/security).
