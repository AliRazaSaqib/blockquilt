import type { BlockQuiltDocument } from "blockquilt/schema";

/**
 * Mock model: streams a canned blockquilt document in small chunks so you can
 * see progressive rendering without an API key.
 *
 * To use a real model, replace `mockModel` with a provider call that returns a
 * text stream of blockquilt JSON. See README.md → "Use a real LLM".
 */
function mockModel(prompt: string): BlockQuiltDocument {
  return {
    version: "1",
    blocks: [
      { type: "text", variant: "heading", content: "Hello from blockquilt" },
      {
        type: "text",
        format: "markdown",
        content: `You asked: **${prompt.slice(0, 200)}**. This is a mock response.`,
      },
      {
        type: "chart",
        kind: "bar",
        title: "Signups this week",
        data: [
          { label: "Mon", value: 12 },
          { label: "Tue", value: 18 },
          { label: "Wed", value: 15 },
          { label: "Thu", value: 24 },
          { label: "Fri", value: 30 },
        ],
      },
      {
        type: "form",
        id: "newsletter",
        title: "Join the newsletter",
        submitLabel: "Subscribe",
        fields: [{ type: "email", name: "email", label: "Email", required: true }],
      },
    ],
  };
}

export async function POST(request: Request): Promise<Response> {
  const { prompt } = (await request.json().catch(() => ({}))) as { prompt?: unknown };
  if (typeof prompt !== "string" || prompt.trim() === "" || prompt.length > 2_000) {
    return Response.json({ error: "prompt must be a non-empty string" }, { status: 400 });
  }

  const text = JSON.stringify(mockModel(prompt));
  const encoder = new TextEncoder();
  let index = 0;
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (index >= text.length) return controller.close();
      await new Promise((resolve) => setTimeout(resolve, 20));
      controller.enqueue(encoder.encode(text.slice(index, index + 24)));
      index += 24;
    },
  });

  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
