# blockquilt Next.js starter

A minimal Next.js (App Router) + Tailwind CSS v4 chat app that renders streamed model output with [blockquilt](https://github.com/AliRazaSaqib/blockquilt), the safe and accessible generative UI kit.

It runs in **mock mode** out of the box: no API key needed.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAliRazaSaqib%2Fblockquilt%2Ftree%2Fmain%2Ftemplates%2Fnextjs-starter&project-name=blockquilt-starter&repository-name=blockquilt-starter)

## Get started

```bash
npx degit AliRazaSaqib/blockquilt/templates/nextjs-starter my-app
cd my-app
npm install
npm run dev
```

Open http://localhost:3000 and send a message.

## How it works

| File                    | What it does                                                                                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/globals.css`       | `@import "blockquilt/theme.css"` registers the theme tokens and makes Tailwind scan blockquilt's components. Override `--bq-*` variables to brand it. |
| `app/api/chat/route.ts` | Returns a **text stream of blockquilt JSON**. Currently a mock.                                                                                       |
| `app/page.tsx`          | Passes `response.body` to `useBlockQuiltStream()` and renders `<BlockQuilt />`. Finished blocks appear while the rest is still streaming.             |

Buttons and form submits call your `onAction` handler. The model can only _name_ an action; your code decides what happens.

## Use a real LLM

Replace the mock in `app/api/chat/route.ts` with a provider call that streams blockquilt JSON. Pick one:

### Anthropic (tool use)

```bash
npm install @anthropic-ai/sdk
```

```ts
import Anthropic from "@anthropic-ai/sdk";
import { blockquiltSystemPrompt, getJsonSchema } from "blockquilt/schema";

const client = new Anthropic(); // reads ANTHROPIC_API_KEY

export async function POST(request: Request) {
  const { prompt } = await request.json();
  const stream = client.beta.messages.stream({
    model: "claude-opus-5-5",
    max_tokens: 64000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: `${blockquiltSystemPrompt}\n\nAlways answer by calling the render_ui tool exactly once.`,
    tools: [
      {
        name: "render_ui",
        description: "Render the answer as a blockquilt document.",
        input_schema: getJsonSchema() as Anthropic.Tool.InputSchema,
        eager_input_streaming: true,
      },
    ],
    tool_choice: { type: "auto" },
    messages: [{ role: "user", content: prompt }],
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "input_json_delta") {
            controller.enqueue(encoder.encode(event.delta.partial_json));
          }
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
    cancel: () => stream.abort(),
  });
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
```

### Vercel AI SDK (any provider)

```ts
import { streamText } from "ai";
import { openai } from "@ai-sdk/openai";
import { blockquiltSystemPrompt } from "blockquilt/schema";

export async function POST(request: Request) {
  const { prompt } = await request.json();
  return streamText({
    model: openai("gpt-4.1"),
    system: blockquiltSystemPrompt,
    prompt,
  }).toTextStreamResponse();
}
```

More adapters (OpenAI structured outputs, Anthropic, AI SDK) live in the blockquilt repo's [`examples/`](https://github.com/AliRazaSaqib/blockquilt/tree/main/examples) folder.

## Before you deploy a real model

- Add authentication and rate limiting to `/api/chat`; it spends your API credits.
- Keep the API key server-side (never prefix it with `NEXT_PUBLIC_`).
- Handle every `actionId` explicitly in `onAction` and ignore unknown ones.
