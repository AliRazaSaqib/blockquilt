# Provider adapters

blockquilt core has no LLM dependency. These adapters show how to get blockquilt JSON out of each provider as a **text stream**, which the browser renders with `useBlockQuiltStream(response.body)`.

Each route is a standard Web `Request` → `Response` handler, so it works as a Next.js App Router route (`app/api/ui/route.ts`) and in any runtime with Web streams. They are typechecked in CI against the real SDKs.

| Folder                                                              | Provider            | Technique                                                                                     | Env vars                         |
| ------------------------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------- | -------------------------------- |
| [`anthropic-tool-use`](./anthropic-tool-use/route.ts)               | Anthropic           | `render_ui` tool with `input_schema: getJsonSchema()`, streaming `input_json_delta` fragments | `ANTHROPIC_API_KEY`              |
| [`openai-structured-outputs`](./openai-structured-outputs/route.ts) | OpenAI              | `response_format: { type: "json_schema" }`, streaming content deltas                          | `OPENAI_API_KEY`, `OPENAI_MODEL` |
| [`vercel-ai-sdk`](./vercel-ai-sdk/route.ts)                         | Any AI SDK provider | `streamText` + `blockquiltSystemPrompt` → `toTextStreamResponse()`                            | Provider key                     |
| [`client/StreamingAnswer.tsx`](./client/StreamingAnswer.tsx)        | –                   | Shared client: POST a prompt, stream the response into `<BlockQuilt />`                       | –                                |

## Notes

- **Validation lives in blockquilt.** Even with structured outputs, output can be truncated (max tokens, refusals, network). The hook reports incomplete JSON as `stream.error`, and the renderer validates every block, so you don't need extra parsing on the server.
- **Anthropic.** The adapter uses `claude-opus-5-5` with `eager_input_streaming: true`, so tool input streams as it's generated, and `fallbacks: "default"` (server-side fallback beta), so a safety-classifier decline is retried on a fallback model. Forced `tool_choice` isn't supported on this model, so the system prompt asks for exactly one `render_ui` call.
- **OpenAI.** `strict: false` is required because strict mode demands every property be required and rejects some keywords (`maxLength`, recursive refs) the schema uses.
- **Security.** Keep keys server-side, add auth and rate limiting to these routes, and treat `onAction` payloads as untrusted input.
