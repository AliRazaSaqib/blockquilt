import { formatWait, quotaConfig, quotaContact, refundQuota, takeQuota } from "@/lib/free-quota";
import { mockStream, pickMockResponse } from "@/lib/mock-responses";
import { resolveModel } from "@/lib/models";
import { streamFromAnthropic, streamFromGemini, streamFromOpenAI } from "@/lib/providers";

/**
 * Streams a blockquilt document for a prompt. The browser chooses a model by
 * allowlisted id (see lib/models.ts); mock mode is the default, so the demo
 * works with no API key at all.
 *
 * Real models run on the site owner's keys, so each visitor gets a small free
 * quota (default 2 requests per 24 hours, see lib/free-quota.ts). Mock mode is
 * unlimited.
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

  const headers: Record<string, string> = {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "no-store",
    "x-blockquilt-mode": option.provider,
    "x-blockquilt-model": option.label,
  };

  let quotaKey: string | undefined;
  if (option.provider !== "mock" && quotaConfig().enabled) {
    let quota;
    try {
      quota = await takeQuota(request);
    } catch (error) {
      // Fail closed: without a working counter, real models stay off so the
      // site owner's key can't be used without limit.
      console.error("[api/chat] quota store", error);
      return Response.json(
        { error: "The free AI quota is unavailable right now. The Mock model still works." },
        { status: 503 },
      );
    }
    if (!quota.allowed) {
      return Response.json(
        {
          error: `You've used your ${quota.limit} free AI requests (shared across all models). Try again in ${formatWait(quota.resetSeconds)}, or switch to the Mock model, which is free and unlimited. Need more requests? Email ${quotaContact()}.`,
          quota: {
            limit: quota.limit,
            remaining: 0,
            resetSeconds: quota.resetSeconds,
            contact: quotaContact(),
          },
        },
        {
          status: 429,
          headers: { "retry-after": String(quota.resetSeconds), "cache-control": "no-store" },
        },
      );
    }
    quotaKey = quota.key;
    headers["x-demo-quota-limit"] = String(quota.limit);
    headers["x-demo-quota-remaining"] = String(quota.remaining);
  }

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
    // The model never answered, so the visitor keeps this request.
    if (quotaKey) await refundQuota(quotaKey).catch(() => {});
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
