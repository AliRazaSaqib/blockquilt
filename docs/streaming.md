# Streaming

LLMs produce JSON token by token. blockquilt renders it progressively: each block appears as soon as its JSON is complete, and a skeleton holds the place of the block in progress.

## The hook

```tsx
const stream = useBlockQuiltStream(source, { done, signal, maxInputLength });
```

`source` can be:

| Source                                 | Typical origin                                                                    |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| `ReadableStream<Uint8Array \| string>` | `fetch(...).body` from a route that streams text                                  |
| `AsyncIterable<string \| Uint8Array>`  | An SDK's async iterator, or your own generator                                    |
| `string` that grows over time          | A chat message's text (for example the text parts of an AI SDK `useChat` message) |
| `null` / `undefined`                   | Idle                                                                              |

It returns:

| Field         | Meaning                                                                                 |
| ------------- | --------------------------------------------------------------------------------------- |
| `blocks`      | Blocks whose JSON is closed. Pass to `<BlockQuilt blocks>`.                             |
| `pending`     | `{ type? }` for the block still streaming, or `null`. Pass to `<BlockQuilt pending>`.   |
| `isStreaming` | `true` while more tokens are expected. Pass to `<BlockQuilt isStreaming>`.              |
| `isComplete`  | The stream ended (or, for strings, the JSON root closed or `done` is `true`).           |
| `error`       | Malformed JSON, a transport error, or a stream that ended before the JSON was complete. |
| `text`        | Raw text received so far (handy for debugging).                                         |

Options:

| Option           | Meaning                                                                                                                                 |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `done`           | For string sources: whether the string is final. Defaults to "the root JSON value closed".                                              |
| `signal`         | An `AbortSignal`. Aborting it cancels the stream (and the underlying `fetch`). Finished blocks stay; `isComplete` becomes `true`.       |
| `maxInputLength` | Maximum characters accepted (default 512,000). Longer output stops the stream with an `INPUT_LIMIT` error; earlier blocks stay visible. |

The hook also cancels the stream when the component unmounts, so an abandoned response does not keep downloading. Updates are batched to one per animation frame, so a fast stream does not re-render on every chunk.

```tsx
const controller = useMemo(() => new AbortController(), [response]);
const stream = useBlockQuiltStream(response.body, { signal: controller.signal });
// <button onClick={() => controller.abort()}>Stop</button>
```

```tsx
const stream = useBlockQuiltStream(response.body);
return (
  <BlockQuilt blocks={stream.blocks} pending={stream.pending} isStreaming={stream.isStreaming} />
);
```

## What the parser guarantees

- **Only finished blocks render.** A table never appears with half its rows; a form never appears without its submit button.
- **No flicker.** Finished blocks keep the same object identity across updates, and `<BlockQuilt>` skips re-validating and re-rendering blocks that did not change, so only the newest block renders on each update.
- **Mistakes don't erase work.** If the model emits invalid JSON partway through, blocks finished before the error stay visible and `error` explains what went wrong.
- **Tolerant input.** Leading prose and Markdown code fences (`Sure! ```json {...`) are skipped, including prose with brackets such as `see [1]`. Trailing text after the JSON is ignored.
- **Safe.** The parser is linear time, has a nesting limit (no stack overflow on hostile input), never throws, and never lets `__proto__` keys modify prototypes. Everything it produces still goes through the guard and schema validation before it renders.
- **StrictMode-safe.** Each stream is read exactly once, even when React mounts effects twice in development.

The test suite parses **every prefix** of a large fixture document and checks that the finished blocks are always an exact prefix of the final result. It also feeds randomly chunked byte streams that split multi-byte UTF-8 characters.

## Accessibility while streaming

- The renderer root gets `aria-busy="true"` while streaming, so screen readers don't read half-built content.
- Skeletons are `aria-hidden`, and their pulse animation respects `prefers-reduced-motion`.
- A single polite live region announces **"Response ready."** when streaming ends. It is not announced on every token. Customize it with `completionMessage`, or disable it with `completionMessage={false}` if your chat UI already announces messages.

## Without React

The parser is framework-free and lives in the server-safe entry:

```ts
import { parseStreamingBlocks, parsePartialJson } from "blockquilt/schema";

const snapshot = parseStreamingBlocks(textSoFar);
// { blocks, pending, complete, error? }
```

## Producing the stream

Your server returns a text stream of blockquilt JSON. The [`examples/`](../examples) folder has complete route handlers:

- **Anthropic tool use.** Declare a `render_ui` tool with `input_schema: getJsonSchema()` and `eager_input_streaming: true`, then forward `input_json_delta.partial_json` fragments.
- **OpenAI structured outputs.** Set `response_format: { type: "json_schema", json_schema: { schema: getJsonSchema(), strict: false } }` and forward content deltas. (Strict mode requires every property to be required, which this schema intentionally doesn't do.)
- **Vercel AI SDK.** Call `streamText({ system: blockquiltSystemPrompt, ... }).toTextStreamResponse()`.

Whatever the provider, blockquilt validates the output itself, so a provider's own schema validation is a bonus, not a requirement.
