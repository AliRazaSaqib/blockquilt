"use client";

export interface ModelInfo {
  id: string;
  provider: "mock" | "anthropic" | "openai" | "gemini";
  label: string;
  available: boolean;
  hint?: string;
}

const groups: Array<{ provider: ModelInfo["provider"]; label: string }> = [
  { provider: "mock", label: "Demo" },
  { provider: "anthropic", label: "Anthropic (Claude)" },
  { provider: "openai", label: "OpenAI (ChatGPT)" },
  { provider: "gemini", label: "Google (Gemini)" },
];

/**
 * Native <select> grouped by provider. Models without a configured API key
 * are listed but disabled, with a hint saying which key to add.
 */
export function ModelPicker({
  models,
  value,
  onChange,
  disabled,
}: {
  models: ModelInfo[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="relative w-full sm:w-auto">
      <label htmlFor="model-picker" className="sr-only">
        Model
      </label>
      {/* appearance-none removes the browser's edge-hugging arrow; a padded chevron replaces it. */}
      <select
        id="model-picker"
        value={value}
        disabled={disabled || models.length === 0}
        onChange={(event) => onChange(event.target.value)}
        className="h-full w-full cursor-pointer appearance-none truncate rounded-xl border border-zinc-200 bg-zinc-50 py-2 pl-3 pr-9 text-sm text-zinc-800 focus-visible:outline-2 focus-visible:outline-indigo-500 disabled:cursor-not-allowed disabled:opacity-60 sm:w-[13rem] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
      >
        {models.length === 0 && <option value="">Loading models…</option>}
        {groups.map((group) => {
          const options = models.filter((m) => m.provider === group.provider);
          if (options.length === 0) return null;
          return (
            <optgroup key={group.provider} label={group.label}>
              {options.map((model) => (
                <option key={model.id} value={model.id} disabled={!model.available}>
                  {model.label}
                  {model.available ? "" : ` (${model.hint})`}
                </option>
              ))}
            </optgroup>
          );
        })}
      </select>
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500 dark:text-zinc-400"
      >
        <path d="m5 7.5 5 5 5-5" />
      </svg>
    </div>
  );
}
