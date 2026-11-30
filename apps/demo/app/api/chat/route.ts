import { mockStream, pickMockResponse } from "@/lib/mock-responses";
import { resolveModel } from "@/lib/models";
import { streamFromAnthropic, streamFromGemini, streamFromOpenAI } from "@/lib/providers";

/**
 * Streams a blockquilt document for a prompt. The browser chooses a model by
 * allowlisted id (see lib/models.ts); mock mode is the default, so the demo
 * works with no API key at all.
 */
export async function POST(request: Request): Promise<Response> {
  let body: { prompt?: unknown; model?: unknown };
  try {
    body = (await request.json()) as { prompt?: unknown; model?: unknown };
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { prompt } = body;
  if (typeof prompt !== "string" || prompt.trim() === "" || prompt.length > 2_000) {
    return Response.json(
      { error: "prompt must be a non-empty string under 2,000 characters" },
      { status: 400 },
    );
  }

  const resolved = resolveModel(body.model);
  if (!resolved.ok) return Response.json({ error: resolved.error }, { status: 400 });
  const { option } = resolved;

  const headers = {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "no-store",
    "x-blockquilt-mode": option.provider,
    "x-blockquilt-model": option.label,
  };

  try {
    const stream =
      option.provider === "anthropic"
        ? await streamFromAnthropic(prompt, request.signal, option.model, option.fallback ?? false)
        : option.provider === "openai"
          ? await streamFromOpenAI(prompt, request.signal, option.model)
          : option.provider === "gemini"
            ? await streamFromGemini(prompt, request.signal, option.model)
            : mockStream(pickMockResponse(prompt), request.signal);
    return new Response(stream, { headers });
  } catch (error) {
    console.error("[api/chat]", error);
    // Surface the upstream HTTP status (e.g. 401 = bad key, 429 = quota) but
    // never the provider's raw message, which can echo request details.
    const status = (error as { status?: unknown }).status;
    const keyName =
      option.provider === "openai"
        ? "OPENAI_API_KEY"
        : option.provider === "gemini"
          ? "GEMINI_API_KEY"
          : "ANTHROPIC_API_KEY";
    const reason =
      status === 401 || status === 403
        ? ` (${status}: check ${keyName})`
        : status === 429
          ? " (429: rate limit or quota exceeded; check your billing)"
          : status === 503
            ? " (503: the model is overloaded right now; try again or pick another model)"
            : status === 404
              ? " (404: this model isn't available to your account)"
              : typeof status === "number"
                ? ` (${status})`
                : "";
    return Response.json({ error: `${option.label} request failed${reason}.` }, { status: 502 });
  }
}
