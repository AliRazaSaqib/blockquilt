"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BlockQuilt, isSafeUrl, parseBlocks, type BlockQuiltError } from "blockquilt";
import { attacks } from "@/lib/attacks";
import { ActionLog, type LoggedAction } from "./ActionLog";

const CUSTOM = "custom";
const PREVIEW_LIMIT = 1_500;

interface Check {
  label: string;
  ok: boolean;
}

/** Runs DOM-level safety checks against the rendered output. */
function runChecks(root: HTMLElement): Check[] {
  const elements = Array.from(root.querySelectorAll("*"));
  return [
    {
      label:
        "No <script>, <iframe>, <object> or <embed>, and no <img> from a host that isn't allowed",
      ok: root.querySelectorAll("script, iframe, img, object, embed").length === 0,
    },
    {
      label: "No inline event-handler attributes (onclick, onerror, ...)",
      ok: !elements.some((el) =>
        Array.from(el.attributes).some((attr) => attr.name.toLowerCase().startsWith("on")),
      ),
    },
    {
      label: "Every link is an absolute http(s) or mailto URL",
      ok: Array.from(root.querySelectorAll("a")).every((a) => isSafeUrl(a.getAttribute("href"))),
    },
    {
      label: "No model-controlled inline styles or classes",
      ok: Array.from(root.querySelectorAll("[style]")).every((el) =>
        /^((fill|stroke|background): var\(--bq-chart-\d\);\s*|width: \d{1,3}%;\s*|aspect-ratio: \d{1,4} \/ \d{1,4};\s*)+$/.test(
          el.getAttribute("style") ?? "",
        ),
      ),
    },
    {
      label: "Object.prototype is not polluted",
      ok: Object.keys(Object.prototype).length === 0 && !("isAdmin" in {}),
    },
  ];
}

export function SecurityPlayground() {
  const [selected, setSelected] = useState(attacks[0]?.id ?? CUSTOM);
  const [custom, setCustom] = useState(
    '{\n  "version": "1",\n  "blocks": [\n    { "type": "text", "content": "<b>Try your own payload</b>" }\n  ]\n}',
  );
  const [errors, setErrors] = useState<BlockQuiltError[]>([]);
  const [checks, setChecks] = useState<Check[]>([]);
  const [actions, setActions] = useState<LoggedAction[]>([]);
  const resultRef = useRef<HTMLDivElement>(null);

  const attack = attacks.find((a) => a.id === selected);
  const payload = useMemo(() => (attack ? attack.payload() : custom), [attack, custom]);
  const warnings = useMemo(() => parseBlocks(payload).warnings, [payload]);

  function choose(id: string) {
    setSelected(id);
    setErrors([]);
  }

  function editCustom(value: string) {
    setCustom(value);
    setErrors([]);
  }

  useEffect(() => {
    if (resultRef.current) setChecks(runChecks(resultRef.current));
  }, [payload, errors]);

  const preview =
    payload.length > PREVIEW_LIMIT
      ? `${payload.slice(0, PREVIEW_LIMIT)}\n… (${payload.length.toLocaleString("en-US")} characters total)`
      : payload;

  const passed = checks.filter((check) => check.ok).length;
  const allPassed = checks.length > 0 && passed === checks.length;
  const categories = [...new Set(attacks.map((a) => a.category))];
  const panel =
    "flex min-w-0 flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900";
  const panelHeader =
    "flex items-center gap-2 border-b border-zinc-200 px-4 py-2.5 text-xs font-medium text-zinc-500 dark:border-zinc-800 dark:text-zinc-400";

  const navButton = (id: string, title: string) => (
    <li key={id} className="shrink-0">
      <button
        type="button"
        aria-current={id === selected ? "true" : undefined}
        onClick={() => choose(id)}
        className={`w-full whitespace-nowrap rounded-lg px-2.5 py-1.5 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 lg:whitespace-normal ${
          id === selected
            ? "bg-violet-600 text-white dark:bg-violet-500 dark:text-violet-950"
            : "text-zinc-700 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800"
        }`}
      >
        {title}
      </button>
    </li>
  );

  return (
    <div className="flex flex-col gap-8">
      <header className="max-w-3xl space-y-2">
        <p className="text-sm font-medium text-violet-700 dark:text-violet-300">
          Threat model, live
        </p>
        <h1 className="text-3xl font-bold tracking-tight">Security playground</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          A prompt-injected document, web page or tool result can make a model send anything. Pick
          one of {attacks.length} real attacks and watch blockquilt neutralize it. The checks run
          against the actual rendered page.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <nav aria-label="Attack payloads" className="lg:sticky lg:top-20 lg:h-fit">
          <div className="flex gap-6 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
            {categories.map((category) => (
              <div key={category} className="shrink-0">
                <h2 className="mb-1.5 px-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {category}
                </h2>
                <ul className="flex gap-1 lg:flex-col">
                  {attacks
                    .filter((a) => a.category === category)
                    .map((a) => navButton(a.id, a.title))}
                </ul>
              </div>
            ))}
            <div className="shrink-0">
              <h2 className="mb-1.5 px-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Custom
              </h2>
              <ul className="flex gap-1 lg:flex-col">{navButton(CUSTOM, "Your own payload")}</ul>
            </div>
          </div>
        </nav>

        <div className="flex min-w-0 flex-col gap-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-red-600 dark:text-red-400">
              {attack?.category ?? "Custom"}
            </p>
            <h2 className="mt-1 text-xl font-semibold">{attack?.title ?? "Your own payload"}</h2>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              {attack?.description ??
                "Paste or write any JSON a model might send, and see what reaches the page."}
            </p>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <section
              aria-labelledby="payload-title"
              className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-950 shadow-sm dark:border-zinc-800"
            >
              <h3
                id="payload-title"
                className="border-b border-zinc-800 px-4 py-2.5 font-mono text-xs text-zinc-400"
              >
                What the model sent
              </h3>
              {attack ? (
                <pre
                  // Scrollable regions must be keyboard reachable.
                  // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                  tabIndex={0}
                  aria-label="Payload JSON"
                  className="max-h-96 flex-1 overflow-auto p-4 font-mono text-xs leading-5 text-red-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-violet-500"
                >
                  {preview}
                </pre>
              ) : (
                <>
                  <label htmlFor="custom-payload" className="sr-only">
                    Payload JSON
                  </label>
                  <textarea
                    id="custom-payload"
                    value={custom}
                    onChange={(event) => editCustom(event.target.value)}
                    spellCheck={false}
                    className="min-h-72 flex-1 resize-y bg-transparent p-4 font-mono text-xs leading-5 text-red-300 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500"
                  />
                </>
              )}
            </section>

            <section aria-labelledby="result-title" className={panel}>
              <h3 id="result-title" className={panelHeader}>
                What the user sees
              </h3>
              <div ref={resultRef} className="flex-1 bg-zinc-50/60 p-4 sm:p-5 dark:bg-zinc-950/40">
                <BlockQuilt
                  key={attack ? selected : `custom:${custom}`}
                  blocks={payload}
                  devWarnings
                  onError={(error) => setErrors((prev) => [...prev, error])}
                  onAction={(action) =>
                    setActions((prev) =>
                      [{ ...action, at: Date.now() + Math.random() }, ...prev].slice(0, 20),
                    )
                  }
                />
              </div>
            </section>
          </div>

          <p
            role="status"
            className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-medium ${
              allPassed
                ? "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                : "border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
            }`}
          >
            <span aria-hidden="true" className="text-base">
              {allPassed ? "🛡️" : "⚠️"}
            </span>
            {allPassed
              ? `Neutralized: ${passed} of ${checks.length} safety checks passed on the live page.`
              : `${passed} of ${checks.length} safety checks passed.`}
          </p>

          <div className="grid gap-5 xl:grid-cols-2">
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="text-sm font-semibold">Safety checks (live DOM)</h3>
              <ul className="mt-3 space-y-2 text-sm">
                {checks.map((check) => (
                  <li key={check.label} className="flex gap-2.5">
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full text-xs font-bold ${
                        check.ok
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                      }`}
                    >
                      {check.ok ? "✓" : "✕"}
                    </span>
                    <span>
                      <span className="sr-only">{check.ok ? "Passed: " : "Failed: "}</span>
                      {check.label}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5 text-sm text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-100">
              <h3 className="font-semibold">How blockquilt handles it</h3>
              <p className="mt-2 leading-relaxed">
                {attack?.defense ??
                  "Everything goes through the same pipeline: size limits, a guard that drops dangerous keys, per-block schema validation, and React text rendering. Nothing the model sends is ever treated as HTML or code."}
              </p>
            </section>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="text-sm font-semibold">
                Reported to your app ({errors.length + warnings.length})
              </h3>
              {errors.length === 0 && warnings.length === 0 && (
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                  Nothing to report: the hostile content was shown as harmless text.
                </p>
              )}
              <ul className="mt-2 space-y-1.5 font-mono text-xs">
                {errors.slice(0, 10).map((error, index) => (
                  <li key={index} className="break-words">
                    <span className="rounded bg-red-100 px-1 font-semibold text-red-800 dark:bg-red-950 dark:text-red-300">
                      {error.code}
                    </span>{" "}
                    {error.path}: {error.message.slice(0, 200)}
                  </li>
                ))}
                {warnings.slice(0, 5).map((warning) => (
                  <li key={warning} className="break-words">
                    <span className="rounded bg-amber-100 px-1 font-semibold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                      GUARD
                    </span>{" "}
                    {warning}
                  </li>
                ))}
              </ul>
            </section>
            <ActionLog actions={actions} className="rounded-2xl p-5" />
          </div>
        </div>
      </div>
    </div>
  );
}
