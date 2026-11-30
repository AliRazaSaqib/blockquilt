/**
 * Vercel AI SDK → blockquilt (streaming).
 *
 * `streamText` with the blockquilt system prompt, returned as a plain text
 * stream. Any AI SDK provider works: swap `openai(...)` for `anthropic(...)`,
 * `google(...)`, etc. The client side is the same `useBlockQuiltStream`.
 *
 * Requires the provider's API key (OPENAI_API_KEY for this example).
 */
import { openai } from "@ai-sdk/openai";
import { streamText } from "ai";
import { blockquiltSystemPrompt } from "blockquilt/schema";

export async function POST(request: Request): Promise<Response> {
  const { prompt } = (await request.json()) as { prompt?: unknown };
  if (typeof prompt !== "string" || prompt.length === 0 || prompt.length > 4_000) {
    return Response.json({ error: "prompt must be a non-empty string" }, { status: 400 });
  }

  const result = streamText({
    model: openai(process.env.OPENAI_MODEL ?? "gpt-4.1"),
    system: blockquiltSystemPrompt,
    prompt,
    abortSignal: request.signal,
  });

  return result.toTextStreamResponse();
}
