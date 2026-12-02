<div align="center">

# blockquilt

**The safe and accessible generative UI kit.**

Let an LLM answer with real UI (charts, tables, forms, cards) by returning JSON.<br/>
blockquilt validates every block and renders accessible React + Tailwind components.<br/>
The model can shape the interface. It can never inject HTML or run code.

[![npm](https://img.shields.io/npm/v/blockquilt?color=4f46e5)](https://www.npmjs.com/package/blockquilt)
[![CI](https://github.com/AliRazaSaqib/blockquilt/actions/workflows/ci.yml/badge.svg)](https://github.com/AliRazaSaqib/blockquilt/actions/workflows/ci.yml)
[![bundle size](https://deno.bundlejs.com/badge?q=blockquilt&config=%7B%22esbuild%22%3A%7B%22external%22%3A%5B%22react%22%2C%22react-dom%22%2C%22react%2Fjsx-runtime%22%2C%22zod%22%5D%7D%7D)](https://bundlejs.com/?q=blockquilt&config=%7B%22esbuild%22%3A%7B%22external%22%3A%5B%22react%22%2C%22react-dom%22%2C%22react%2Fjsx-runtime%22%2C%22zod%22%5D%7D%7D)
[![license](https://img.shields.io/npm/l/blockquilt)](./LICENSE)

[Live demo](https://blockquilt.vercel.app) · [Security playground](https://blockquilt.vercel.app/security) · [Docs](./docs) · [Starter template](./templates/nextjs-starter)

</div>

<p align="center">
  <a href="https://blockquilt.vercel.app"><img src="./docs/assets/demo-home.png" alt="The blockquilt demo home page: let AI answer with real, safe UI, with a three-step explanation from question to JSON to rendered UI" width="900"></a>
</p>

| [Chat (streaming)](https://blockquilt.vercel.app)                                                                      | [Block gallery](https://blockquilt.vercel.app/gallery)                                                                                    | [Security playground](https://blockquilt.vercel.app/security)                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| [![A streamed answer with stats, a bar chart and a table](./docs/assets/demo-chat.png)](https://blockquilt.vercel.app) | [![The block gallery with a live JSON editor next to the preview](./docs/assets/demo-gallery.png)](https://blockquilt.vercel.app/gallery) | [![The security playground neutralizing a script-injection payload](./docs/assets/demo-security.png)](https://blockquilt.vercel.app/security) |

## Why blockquilt

Chat and agent apps increasingly want the model to answer with UI instead of walls of text. Rendering model output as UI means **untrusted input is now deciding what your users see and click**. A prompt-injected document, web page or tool result can make the model emit anything.

Most teams hand-roll this: a JSON format, a switch statement, some components, and hope. blockquilt is that layer, done carefully:

- **Safe by default.** Strings are always text. No `dangerouslySetInnerHTML` anywhere (lint-enforced). Links are allow-listed (`https`, `http`, `mailto`). Unknown props such as `onClick`, `style` and `className` are stripped. Depth, size and string length are capped. Buttons and forms only emit events to _your_ code. See the [threat model](./SECURITY.md).
- **Accessible by default.** Semantic HTML, labelled inputs, keyboard-first forms and tabs, visible focus rings, text alternatives and data tables for charts, and polite `aria-live` announcements while streaming. Every block is tested with axe, and every color pair is tested for WCAG AA contrast.
- **Tiny.** Zero runtime dependencies besides React and Zod. **About 23 kB min+gzip** for all 15 blocks (React and Zod excluded), reported in CI with a size budget.
- **Streaming-native.** A tolerant partial-JSON parser renders each block the moment it's complete, with skeletons for the rest.
- **Tailwind v4-native.** One CSS import registers the theme tokens and the class sources. Theme it with CSS variables, and it follows _your_ `dark` variant.
- **Provider-agnostic.** Works with Anthropic, OpenAI, the Vercel AI SDK, or anything that produces text.

## Features

- 15 blocks: `text`, `card`, `table`, `list`, `form`, `chart` (bar, line, pie), `alert`, `button`, `stats`, `tabs`, `timeline`, `code`, `image`, `progress`, `keyvalue`
- `<BlockQuilt />` renderer with per-block validation, so one bad block never breaks the response
- Configurable fallback: hidden in production, a visible warning in development, plus `onError`
- `useBlockQuiltStream()` for strings, `ReadableStream`s and async iterables
- Custom blocks with `defineBlock()` + `createRegistry()`, and component overrides per type
- `parseBlocks()` for strict server-side validation with readable, path-qualified errors
- `getJsonSchema()` and `blockquiltSystemPrompt` for structured outputs, tool use and prompts
- A server-safe entry (`blockquilt/schema`) with no React import, for route handlers and edge functions
- ESM + CJS, full TypeScript types, `"use client"` built in for Next.js App Router

## Quick start (60 seconds)

### 1. Install

```bash
npm install blockquilt zod
# pnpm add blockquilt zod · yarn add blockquilt zod
```

### 2. Add the styles (Tailwind v4)

```css
/* app/globals.css */
@import "tailwindcss";
@import "blockquilt/theme.css"; /* registers tokens + tells Tailwind to scan blockquilt */
```

That's it. `theme.css` contains an `@source` pointing at blockquilt's compiled components, so their classes are generated without extra config. If your setup ignores `@source` in imported files, add it yourself:

```css
@source "../node_modules/blockquilt/dist";
```

<details>
<summary><strong>Tailwind v3</strong></summary>

```js
// tailwind.config.js
module.exports = {
  content: ["./app/**/*.{ts,tsx}", "./node_modules/blockquilt/dist/**/*.js"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        bq: Object.fromEntries(
          [
            "surface",
            "surface-muted",
            "border",
            "input",
            "fg",
            "fg-muted",
            "primary",
            "primary-hover",
            "primary-fg",
            "ring",
            "danger",
            "danger-hover",
            "danger-fg",
            "info",
            "info-bg",
            "success",
            "success-bg",
            "warning",
            "warning-bg",
            "error",
            "error-bg",
            "chart-1",
            "chart-2",
            "chart-3",
            "chart-4",
            "chart-5",
          ].map((name) => [name, `var(--bq-${name})`]),
        ),
      },
      borderRadius: { bq: "var(--bq-radius)", "bq-sm": "var(--bq-radius-sm)" },
    },
  },
};
```

```ts
// app/layout.tsx
import "blockquilt/tokens.css"; // CSS variables; dark values apply under .dark or [data-theme="dark"]
```

</details>

### 3. Render

```tsx
"use client";
import { BlockQuilt } from "blockquilt";

const json = {
  version: "1",
  blocks: [
    { type: "text", variant: "heading", content: "Q3 at a glance" },
    {
      type: "chart",
      kind: "bar",
      title: "Revenue",
      data: [
        { label: "Jul", value: 120 },
        { label: "Aug", value: 150 },
      ],
    },
    { type: "button", label: "Download report", actionId: "download-report" },
  ],
};

export function Answer() {
  return (
    <BlockQuilt
      blocks={json}
      onAction={({ actionId, payload }) => console.log(actionId, payload)}
      onError={(error) => console.warn(error.code, error.path, error.message)}
    />
  );
}
```

Want a working app instead? Use the [Next.js starter](./templates/nextjs-starter):

```bash
npx degit AliRazaSaqib/blockquilt/templates/nextjs-starter my-app
```

## The schema

A document is `{ "version": "1", "blocks": [...] }`. Every block is discriminated by `type`.

| Block      | Key props                                                                     | Notes                                                                        |
| ---------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `text`     | `content`, `variant` (body · heading · caption), `level`, `format`            | `format: "markdown"` allows `**bold**`, `*italic*`, `` `code` ``, safe links |
| `card`     | `title`, `description`, `children[]`, `actions[]`                             | Container, rendered as a named `<section>`                                   |
| `table`    | `columns[{key,label,align}]`, `rows[]`, `caption`                             | Up to 500 rows, keyboard-scrollable region                                   |
| `list`     | `items[]`, `ordered`, `format`                                                | Up to 100 items                                                              |
| `form`     | `id`, `fields[]`, `submitLabel`                                               | text, email, number, textarea, select, checkbox, radio, date                 |
| `chart`    | `kind` (bar · line · pie), `title`, `data[]` or `series[]`, `summary`, `unit` | SVG, with a generated text summary and a data table                          |
| `alert`    | `variant` (info · success · warning · error), `title`, `message`              | Meaning never conveyed by color alone                                        |
| `button`   | `label`, `actionId`, `variant`, `payload`                                     | Emits `onAction`; never runs code                                            |
| `stats`    | `items[{label,value,change,trend}]`                                           | Description list                                                             |
| `tabs`     | `label`, `tabs[{label, children[]}]`                                          | WAI-ARIA tabs with arrow/Home/End keys                                       |
| `timeline` | `title`, `events[{date, title, description, status}]`, `format`               | Ordered list; ISO dates become `<time>`, current step gets `aria-current`    |
| `code`     | `code`, `language`, `title`                                                   | Plain text in a focusable `<pre>`, copy button; never executed               |
| `image`    | `src` (https), `alt` (required), `caption`, `width`, `height`                 | Loads only hosts listed in `imageHosts`; otherwise shows the alt text        |
| `progress` | `title`, `items[{label, value, max, valueLabel}]`                             | `role="progressbar"` with `aria-valuetext`                                   |
| `keyvalue` | `title`, `items[{label, value}]`, `format`                                    | Description list (`<dl>`)                                                    |

Every limit, type and description: [docs/schema-reference.md](./docs/schema-reference.md) (generated from the Zod schemas).

```ts
import { BlockSchema, BlockQuiltDocumentSchema, type Block } from "blockquilt/schema";
```

## Streaming

```tsx
"use client";
import { useState } from "react";
import { BlockQuilt, useBlockQuiltStream } from "blockquilt";

export function Chat() {
  const [body, setBody] = useState<ReadableStream<Uint8Array> | null>(null);
  const stream = useBlockQuiltStream(body); // also accepts a growing string or an async iterable

  async function ask(prompt: string) {
    const response = await fetch("/api/chat", { method: "POST", body: JSON.stringify({ prompt }) });
    setBody(response.body);
  }

  return (
    <BlockQuilt
      blocks={stream.blocks} // only blocks whose JSON is complete
      pending={stream.pending} // the block in progress, so a matching skeleton shows
      isStreaming={stream.isStreaming} // aria-busy + one polite "Response ready." at the end
    />
  );
}
```

The parser tolerates prose and Markdown code fences before the JSON, never re-renders finished blocks (stable identity), and reports truncated or malformed streams via `stream.error`. Details: [docs/streaming.md](./docs/streaming.md).

## Theming

Everything is a CSS variable. Override any of them:

```css
:root {
  --bq-primary: #0f766e;
  --bq-primary-hover: #115e59;
  --bq-radius: 0.5rem;
}
```

Dark values switch with your Tailwind `dark` variant (media query or class), because `theme.css` uses `@variant dark`. You can also pass host-controlled classes per block type with `classNames={{ card: "shadow-lg" }}`. The model can never set classes. Full token list: [docs/theming.md](./docs/theming.md).

## Custom blocks

```tsx
import { z } from "zod";
import { BlockQuilt, createRegistry, defineBlock } from "blockquilt";

const timeline = defineBlock({
  type: "timeline",
  schema: z.object({
    type: z.literal("timeline"),
    events: z.array(z.object({ date: z.string().max(20), label: z.string().max(200) })).max(20),
  }),
  component: ({ block }) => (
    <ol className="border-l border-bq-border pl-4">
      {block.events.map((event) => (
        <li key={event.date}>
          <strong>{event.date}</strong> {event.label}
        </li>
      ))}
    </ol>
  ),
});

const registry = createRegistry([timeline]);

<BlockQuilt blocks={json} registry={registry} />;
```

To replace a built-in component, use `components={{ card: MyCard }}`. Custom components receive `{ block, className, renderBlocks, emitAction }`.

## Use it with your model

blockquilt has no provider dependency. Give the model `blockquiltSystemPrompt` and/or `getJsonSchema()`, then stream its text into `useBlockQuiltStream`. Complete, typechecked adapters live in [`examples/`](./examples):

| Provider          | Approach                                                                                                         | Example                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| **Anthropic**     | Tool use: a `render_ui` tool whose input schema is the blockquilt schema; tool-input deltas are streamed through | [`examples/anthropic-tool-use`](./examples/anthropic-tool-use/route.ts)               |
| **OpenAI**        | Structured outputs: `response_format: json_schema`                                                               | [`examples/openai-structured-outputs`](./examples/openai-structured-outputs/route.ts) |
| **Vercel AI SDK** | `streamText` with the system prompt, `toTextStreamResponse()`                                                    | [`examples/vercel-ai-sdk`](./examples/vercel-ai-sdk/route.ts)                         |

```ts
// app/api/chat/route.ts (Vercel AI SDK, any provider)
import { streamText } from "ai";
import { openai } from "@ai-sdk/openai";
import { blockquiltSystemPrompt } from "blockquilt/schema";

export async function POST(req: Request) {
  const { prompt } = await req.json();
  return streamText({
    model: openai("gpt-4.1"),
    system: blockquiltSystemPrompt,
    prompt,
  }).toTextStreamResponse();
}
```

### Close the loop

Two helpers make the generated UI part of the conversation:

```ts
import { formatIssuesForModel, parseBlocks, toModelMessage } from "blockquilt";

// 1. A click or submit becomes the user's next message.
<BlockQuilt blocks={blocks} onAction={(action) => send(toModelMessage(action))} />;
// → 'The user clicked "Choose Pro" (action "choose-plan") with data {"plan":"pro"}.'

// 2. Invalid output becomes a short correction request (one retry is usually enough).
const result = parseBlocks(modelOutput);
if (!result.success) send(formatIssuesForModel(result.error));
// → "Your previous answer could not be fully rendered. Problems:
//    - blocks[0].data: …
//    Reply with the complete corrected JSON document only (…)"
```

Your app still decides which actions go back to the model; `toModelMessage` only writes the message. Both helpers are also exported from `blockquilt/schema` for server code.

## How it compares

Several good projects tackle generative UI. This table is based on each project's public README as of November 2026; if something is out of date, please open a PR.

|                                     | **blockquilt**                        | [json-render](https://github.com/vercel-labs/json-render) | [syntux](https://github.com/puffinsoft/syntux) |
| ----------------------------------- | ------------------------------------- | --------------------------------------------------------- | ---------------------------------------------- |
| Approach                            | Fixed, vetted block vocabulary + JSON | Your component catalog (Zod) + JSON spec                  | Model designs a UI for a `value` (JSON DSL)    |
| Frameworks                          | React                                 | React, Vue, Svelte, Solid, React Native, and more         | React (Next.js, React Router, Astro)           |
| Built-in components                 | 15 blocks, Tailwind                   | 36 shadcn/ui components (optional package)                | Uses your components + HTML elements           |
| Streaming                           | ✅                                    | ✅                                                        | ✅                                             |
| State, bindings, expressions        | No (host owns all state)              | ✅ (`$state`, `$cond`, `setState`, …)                     | Reactive updates via a hook                    |
| Model can set `className` / styles  | No (stripped)                         | Depends on your catalog                                   | `className` appears in the schema              |
| Published threat model + fuzz tests | ✅                                    | Not documented                                            | Not documented                                 |
| axe-tested components               | ✅                                    | Not documented                                            | Not documented                                 |
| Built-in charts                     | ✅ SVG (bar, line, pie)               | Via your catalog                                          | Via your components                            |
| License                             | MIT                                   | Apache-2.0                                                | MIT                                            |

**When to pick something else:** if you need Vue, Svelte, React Native, email or PDF output, or a model-driven state model, json-render is far broader. If you want the model to design a layout around arbitrary data and cache it, syntux is built for that. If you already use assistant-ui, its `@assistant-ui/react-generative-ui` package fits naturally. blockquilt is deliberately narrow: a small, audited vocabulary for chat answers, with security and accessibility as the headline features.

## FAQ

**Can a prompt injection still mislead users?** Yes. blockquilt guarantees the model can't execute code, inject markup, restyle your app or trigger actions you didn't wire up. It can still _say_ misleading things in plain text, like any chat UI. See [SECURITY.md](./SECURITY.md#known-limits).

**Does it work with React Server Components?** The main entry ships with `"use client"`, so `<BlockQuilt />` works from server components as a client boundary. Validate on the server with `parseBlocks` from `blockquilt/schema`.

**React 18?** Yes. CI runs the full test suite against React 18 and 19.

**Zod 3?** v0.1 requires Zod 4 (`z.toJSONSchema` is built in, so there's no extra dependency). Zod 3.25 compatibility via `zod/v4` is on the roadmap.

**Why no images or iframes?** Remote images leak user IP addresses and can be used for tracking or phishing; embeds can't be made safe. A host-allow-listed `image` block is on the roadmap.

**How do I handle form submissions?** `onSubmit(formId, values)` receives validated, typed values. blockquilt never makes network requests.

## Roadmap

Planned work, each scoped as a good first issue:

1. **Accordion block.** Disclosure sections built on native `<details>/<summary>` (keyboard support for free), with nested children like `card`. A good tour of "how to add a block" in [CONTRIBUTING.md](./CONTRIBUTING.md#adding-a-new-block-type) ([#11](https://github.com/AliRazaSaqib/blockquilt/issues/11)).
2. **i18n for validation messages.** Accept a `messages` prop (or context) overriding `defaultMessages` in `form-validation.ts`, plus the dev fallback and chart summaries. Include an example locale ([#12](https://github.com/AliRazaSaqib/blockquilt/issues/12)).
3. **More chart types.** Stacked bars, area and scatter in the existing dependency-free SVG renderer, each with generated summaries and data tables ([#13](https://github.com/AliRazaSaqib/blockquilt/issues/13)).
4. **Storybook.** A Storybook (or Ladle) site with one story per block and variant, including the a11y addon and dark mode, deployed from CI ([#14](https://github.com/AliRazaSaqib/blockquilt/issues/14)).
5. **Allow-listed image block.** `image` with `src` restricted to host-configured origins, required `alt` and lazy loading ([#15](https://github.com/AliRazaSaqib/blockquilt/issues/15)).
6. **Zod 3.25 support.** Import from `zod/v4` so apps on Zod 3.25+ don't need a second copy ([#16](https://github.com/AliRazaSaqib/blockquilt/issues/16)).
7. **Vue and Svelte ports.** Reuse the framework-free core (`blockquilt/schema`: schemas, parser, streaming) with native components ([#17](https://github.com/AliRazaSaqib/blockquilt/issues/17)).

Out of scope for now: a visual builder and server-side persistence.

## Contributing

PRs are welcome. Start with [CONTRIBUTING.md](./CONTRIBUTING.md): local setup, scripts, commit style, and a step-by-step guide to adding a block type. Please read the [Code of Conduct](./CODE_OF_CONDUCT.md), and report vulnerabilities privately as described in [SECURITY.md](./SECURITY.md).

## License

[MIT](./LICENSE) © Ali Raza
