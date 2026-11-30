/**
 * Server-side allowlist of models the demo may call. The browser only ever
 * sends an option `id` (e.g. "openai:gpt-4.1"); it can never make the server
 * call an arbitrary model with your API key.
 */
export type ProviderId = "mock" | "anthropic" | "openai" | "gemini";

export interface ModelOption {
  /** Stable id sent by the browser, e.g. "anthropic:claude-opus-5-5". */
  id: string;
  provider: ProviderId;
  /** The provider's model name. */
  model: string;
  label: string;
  /** Anthropic only: use the server-side refusal fallback. */
  fallback?: boolean;
}

export interface ModelListing extends ModelOption {
  available: boolean;
  /** Why the option is unavailable (shown in the picker). */
  hint?: string;
}

const MOCK: ModelOption = {
  id: "mock",
  provider: "mock",
  model: "mock",
  label: "Mock (no API key)",
};

const ANTHROPIC: ModelOption[] = [
  {
    id: "anthropic:claude-opus-5-5",
    provider: "anthropic",
    model: "claude-opus-5-5",
    label: "Claude Opus 5.5",
    fallback: true,
  },
  {
    id: "anthropic:claude-sonnet-5-5",
    provider: "anthropic",
    model: "claude-sonnet-5-5",
    label: "Claude Sonnet 5.5",
    fallback: true,
  },
  // Haiku has no server-side refusal fallback, so it is called without one.
  {
    id: "anthropic:claude-haiku-5-5",
    provider: "anthropic",
    model: "claude-haiku-5-5",
    label: "Claude Haiku 5.5",
    fallback: false,
  },
];

/**
 * Default Gemini choices (free tier). The "-latest" aliases track Google's
 * current Flash-Lite and Flash models; Flash-Lite is the fast, reliable
 * default. Add other models (e.g. Pro on a paid key) via GEMINI_MODELS.
 */
const DEFAULT_GEMINI_MODELS = ["gemini-flash-lite-latest", "gemini-flash-latest"];

function geminiModels(): ModelOption[] {
  const configured = (process.env.GEMINI_MODELS ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter((name) => MODEL_NAME.test(name));
  const names = configured.length > 0 ? configured : DEFAULT_GEMINI_MODELS;
  return names.map((name) => ({
    id: `gemini:${name}`,
    provider: "gemini",
    model: name,
    label: `Gemini · ${name.replace(/^gemini-/, "")}`,
  }));
}

/** Default OpenAI choices; override with OPENAI_MODELS="gpt-a,gpt-b". */
const DEFAULT_OPENAI_MODELS = ["gpt-4.1", "gpt-5.5", "gpt-5.4-mini"];
const MODEL_NAME = /^[a-z0-9][a-z0-9.-]{0,63}$/i;

function openAIModels(): ModelOption[] {
  const configured = (process.env.OPENAI_MODELS ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter((name) => MODEL_NAME.test(name));
  const preferred = process.env.OPENAI_MODEL?.trim();
  const names = configured.length > 0 ? configured : DEFAULT_OPENAI_MODELS;
  const ordered =
    preferred && MODEL_NAME.test(preferred)
      ? [preferred, ...names.filter((n) => n !== preferred)]
      : names;
  return ordered.map((name) => ({
    id: `openai:${name}`,
    provider: "openai",
    model: name,
    label: `ChatGPT · ${name}`,
  }));
}

function providerAvailable(provider: ProviderId): boolean {
  if (provider === "mock") return true;
  if (provider === "anthropic") {
    // An `ant auth login` profile also works; LLM_PROVIDER=anthropic opts in to it.
    return Boolean(
      process.env.ANTHROPIC_API_KEY ||
      process.env.ANTHROPIC_AUTH_TOKEN ||
      process.env.LLM_PROVIDER === "anthropic",
    );
  }
  if (provider === "gemini") return Boolean(geminiApiKey());
  return Boolean(process.env.OPENAI_API_KEY);
}

/** Gemini key from GEMINI_API_KEY (or GOOGLE_API_KEY, the SDK's other convention). */
export function geminiApiKey(): string | undefined {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || undefined;
}

const HINTS: Record<ProviderId, string> = {
  mock: "",
  anthropic: "add ANTHROPIC_API_KEY",
  openai: "add OPENAI_API_KEY",
  gemini: "add GEMINI_API_KEY",
};

/** Every option with availability, plus the default selection. */
export function listModels(): { models: ModelListing[]; defaultId: string } {
  const models = [MOCK, ...ANTHROPIC, ...openAIModels(), ...geminiModels()].map((option) => {
    const available = providerAvailable(option.provider);
    return { ...option, available, hint: available ? undefined : HINTS[option.provider] };
  });

  const preferred = (process.env.LLM_PROVIDER ?? "mock").toLowerCase();
  const defaultOption = models.find((m) => m.available && m.provider === preferred) ?? MOCK;
  return { models, defaultId: defaultOption.id };
}

/** Resolves a browser-supplied id against the allowlist. */
export function resolveModel(
  id: unknown,
): { ok: true; option: ModelOption } | { ok: false; error: string } {
  const { models, defaultId } = listModels();
  const wanted = id === undefined || id === null || id === "" ? defaultId : id;
  const option = models.find((m) => m.id === wanted);
  if (!option) return { ok: false, error: "Unknown model." };
  if (!option.available)
    return {
      ok: false,
      error: `${option.label} is not configured on the server (${option.hint}).`,
    };
  return { ok: true, option };
}
