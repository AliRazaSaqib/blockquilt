import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import { blockquiltSystemPrompt, getJsonSchema } from "blockquilt/schema";
import { geminiApiKey } from "./models";

/**
 * Real-model streaming for the demo. Both functions return a byte stream of
 * raw blockquilt JSON; the browser renders it with useBlockQuiltStream.
 * The same code lives, documented, in /examples.
 */

const encoder = new TextEncoder();

/**
 * Claude via tool use: forwards `render_ui` tool input as it streams.
 * `fallback` enables the server-side refusal fallback (not offered on Haiku).
 *
 * Waits for the first stream event before returning, so authentication,
 * quota and model errors reject here (and become a clean HTTP error in the
 * route) instead of breaking the response mid-stream.
 */
export async function streamFromAnthropic(
  prompt: string,
  signal: AbortSignal,
  model: string,
  fallback: boolean,
): Promise<ReadableStream<Uint8Array>> {
  const client = new Anthropic();
  const stream = client.beta.messages.stream(
    {
      model,
      max_tokens: 64000,
      ...(fallback
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
        : {}),
      system: `${blockquiltSystemPrompt}\n\nAlways answer by calling the render_ui tool exactly once. Do not write any other text.`,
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
    },
    { signal },
  );

  const events = stream[Symbol.asyncIterator]();
  const first = await events.next(); // throws on 401 / 404 / 429 etc.
  let toolIndex: number | undefined;

  /** Returns the tool-input JSON fragment carried by an event, if any. */
  const fragmentOf = (event: (typeof first)["value"]): string | undefined => {
    if (!event || typeof event !== "object") return undefined;
    if (
      event.type === "content_block_start" &&
      event.content_block.type === "tool_use" &&
      toolIndex === undefined
    ) {
      toolIndex = event.index;
    } else if (
      event.type === "content_block_delta" &&
      event.index === toolIndex &&
      event.delta.type === "input_json_delta"
    ) {
      return event.delta.partial_json;
    }
    return undefined;
  };

  let pendingFirst: typeof first | undefined = first;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        for (;;) {
          const next = pendingFirst ?? (await events.next());
          pendingFirst = undefined;
          if (next.done) {
            controller.close();
            return;
          }
          const fragment = fragmentOf(next.value);
          if (fragment) {
            controller.enqueue(encoder.encode(fragment));
            return;
          }
        }
      } catch (error) {
        controller.error(error);
      }
    },
    cancel() {
      stream.abort();
    },
  });
}

/** OpenAI via structured outputs constrained to the blockquilt schema. */
export async function streamFromOpenAI(
  prompt: string,
  signal: AbortSignal,
  model: string,
): Promise<ReadableStream<Uint8Array>> {
  const client = new OpenAI();
  const completion = await client.chat.completions.create(
    {
      model,
      stream: true,
      messages: [
        { role: "system", content: blockquiltSystemPrompt },
        { role: "user", content: prompt },
      ],
      response_format: {
        type: "json_schema",
        json_schema: { name: "blockquilt_document", schema: getJsonSchema(), strict: false },
      },
    },
    { signal },
  );

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of completion) {
          const text = chunk.choices[0]?.delta?.content;
          if (text) controller.enqueue(encoder.encode(text));
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
    cancel() {
      completion.controller.abort();
    },
  });
}

/**
 * Google Gemini in JSON mode. Gemini's constrained decoding rejects the full
 * blockquilt schema ("too many states") and handles a simplified one poorly,
 * so we use JSON mode + `blockquiltSystemPrompt` (which describes every block)
 * and let blockquilt validate the result like any other model output.
 * Measured live: valid documents in ~1.5s on gemini-flash-lite-latest.
 */
export async function streamFromGemini(
  prompt: string,
  signal: AbortSignal,
  model: string,
): Promise<ReadableStream<Uint8Array>> {
  // v1beta hosts the "-latest" model aliases; the SDK defaults to v1.
  const ai = new GoogleGenAI({ apiKey: geminiApiKey(), apiVersion: "v1beta" });
  // Google occasionally stalls under load; never leave the chat waiting forever.
  const limited = AbortSignal.any([signal, AbortSignal.timeout(90_000)]);
  const request = () =>
    ai.models.generateContentStream({
      model,
      contents: prompt,
      config: {
        systemInstruction: blockquiltSystemPrompt,
        responseMimeType: "application/json",
        abortSignal: limited,
      },
    });

  let chunks: Awaited<ReturnType<typeof request>>;
  try {
    chunks = await request();
  } catch (error) {
    // 503 = "high demand", usually brief. Retry once after a short pause.
    if ((error as { status?: unknown }).status !== 503 || limited.aborted) throw error;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    chunks = await request();
  }

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of chunks) {
          const text = chunk.text;
          if (text) controller.enqueue(encoder.encode(text));
        }
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
    async cancel() {
      await chunks.return(undefined);
    },
  });
}
