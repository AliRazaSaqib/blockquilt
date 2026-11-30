/**
 * OpenAI structured outputs → blockquilt (streaming).
 *
 * The model is constrained to the blockquilt JSON Schema via
 * `response_format: json_schema`. Content deltas are forwarded as a plain
 * text stream that `useBlockQuiltStream(response.body)` renders progressively.
 *
 * `strict: false` because OpenAI's strict mode requires every property to be
 * required and disallows some keywords (maxLength, $ref cycles) that the
 * blockquilt schema uses. blockquilt validates the output itself anyway.
 *
 * Requires OPENAI_API_KEY. Set OPENAI_MODEL to choose a model.
 */
import OpenAI from "openai";
import { blockquiltSystemPrompt, getJsonSchema } from "blockquilt/schema";

const client = new OpenAI();

export async function POST(request: Request): Promise<Response> {
  const { prompt } = (await request.json()) as { prompt?: unknown };
  if (typeof prompt !== "string" || prompt.length === 0 || prompt.length > 4_000) {
    return Response.json({ error: "prompt must be a non-empty string" }, { status: 400 });
  }

  const completion = await client.chat.completions.create({
    model: process.env.OPENAI_MODEL ?? "gpt-4.1",
    stream: true,
    messages: [
      { role: "system", content: blockquiltSystemPrompt },
      { role: "user", content: prompt },
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name: "blockquilt_document", schema: getJsonSchema(), strict: false },
    },
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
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

  return new Response(body, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });
}
