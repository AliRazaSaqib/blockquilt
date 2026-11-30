/**
 * Anthropic tool use → blockquilt (streaming).
 *
 * Claude answers by calling a `render_ui` tool whose input schema is the
 * blockquilt JSON Schema. With `eager_input_streaming`, the tool input arrives
 * as `input_json_delta` fragments while it is generated; this handler
 * forwards the raw fragments as a text stream, and the browser renders them
 * progressively with `useBlockQuiltStream(response.body)`.
 *
 * We deliberately forward raw fragments instead of the SDK's parsed input:
 * blockquilt's guard + schemas validate every block before it renders, which
 * is the validation step eager streaming requires.
 *
 * Works as a Next.js App Router route (`app/api/ui/route.ts`) or any runtime
 * with Web Request/Response. Requires ANTHROPIC_API_KEY (or `ant auth login`).
 */
import Anthropic from "@anthropic-ai/sdk";
import { blockquiltSystemPrompt, getJsonSchema } from "blockquilt/schema";

const client = new Anthropic();

const renderUiTool = {
  name: "render_ui",
  description:
    'Render the answer as rich UI. The input is a blockquilt document: {"version":"1","blocks":[...]}.',
  input_schema: getJsonSchema() as Anthropic.Tool.InputSchema,
  eager_input_streaming: true,
};

export async function POST(request: Request): Promise<Response> {
  const { prompt } = (await request.json()) as { prompt?: unknown };
  if (typeof prompt !== "string" || prompt.length === 0 || prompt.length > 4_000) {
    return Response.json({ error: "prompt must be a non-empty string" }, { status: 400 });
  }

  const stream = client.beta.messages.stream({
    model: "claude-opus-5-5",
    max_tokens: 64000,
    // Re-run on a fallback model if a safety classifier declines the request.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: `${blockquiltSystemPrompt}\n\nAlways answer by calling the render_ui tool exactly once. Do not write any other text.`,
    tools: [renderUiTool],
    // Forced tool_choice is not supported on this model; "auto" + the
    // instruction above reliably produces one render_ui call.
    tool_choice: { type: "auto" },
    messages: [{ role: "user", content: prompt }],
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      let toolBlockIndex: number | undefined;
      try {
        for await (const event of stream) {
          if (
            event.type === "content_block_start" &&
            event.content_block.type === "tool_use" &&
            event.content_block.name === "render_ui" &&
            toolBlockIndex === undefined
          ) {
            toolBlockIndex = event.index;
          } else if (
            event.type === "content_block_delta" &&
            event.index === toolBlockIndex &&
            event.delta.type === "input_json_delta"
          ) {
            controller.enqueue(encoder.encode(event.delta.partial_json));
          }
        }
        // A refusal or max_tokens cut leaves the JSON incomplete; the client's
        // useBlockQuiltStream reports that as an error instead of rendering it.
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(body, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
