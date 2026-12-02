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
      label: "No <script>, <iframe>, <img>, <object> or <embed> elements",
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
        /var\(--bq-chart-\d\)/.test(el.getAttribute("style") ?? ""),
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

  return (
    <div className="flex flex-col gap-6">
      <header className="space-y-2">
        <p className="text-sm font-medium text-violet-700 dark:text-violet-300">
          Threat model, live
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Security playground</h1>
        <p className="max-w-3xl text-zinc-600 dark:text-zinc-400">
          Prompt injection can make a model emit anything. Pick a hostile payload and watch
          blockquilt neutralize it. Checks on the right run against the real rendered DOM.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label="Attack payloads" className="min-w-0">
          <ul className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
            {[...attacks, { id: CUSTOM, title: "Your own payload", category: "Custom" }].map(
              (item) => (
                <li key={item.id} className="shrink-0">
                  <button
                    type="button"
                    aria-pressed={item.id === selected}
                    onClick={() => choose(item.id)}
                    className={`w-full rounded-lg border px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 ${
                      item.id === selected
                        ? "border-violet-600 bg-violet-50 dark:border-violet-400 dark:bg-violet-950"
                        : "border-zinc-200 bg-white hover:border-violet-300 dark:border-zinc-800 dark:bg-zinc-900"
                    }`}
                  >
                    <span className="block font-medium">{item.title}</span>
                    <span className="block text-xs text-zinc-600 dark:text-zinc-400">
                      {item.category}
                    </span>
                  </button>
                </li>
              ),
            )}
          </ul>
        </nav>

        <div className="grid min-w-0 gap-6 xl:grid-cols-2">
          <section aria-labelledby="payload-title" className="flex min-w-0 flex-col gap-3">
            <h2 id="payload-title" className="text-lg font-semibold">
              {attack?.title ?? "Your own payload"}
            </h2>
            {attack && (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">{attack.description}</p>
            )}
            {attack ? (
              <pre
                // Scrollable regions must be keyboard reachable.
                // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                tabIndex={0}
                aria-label="Payload JSON"
                className="max-h-80 overflow-auto rounded-xl bg-zinc-900 p-4 font-mono text-xs leading-5 text-zinc-100 focus-visible:outline-2 focus-visible:outline-violet-500 dark:bg-black"
              >
                {preview}
              </pre>
            ) : (
              <>
                <label htmlFor="custom-payload" className="text-sm font-medium">
                  Payload JSON
                </label>
                <textarea
                  id="custom-payload"
                  value={custom}
                  onChange={(event) => editCustom(event.target.value)}
                  spellCheck={false}
                  className="min-h-64 rounded-xl border border-zinc-300 bg-white p-4 font-mono text-xs focus-visible:outline-2 focus-visible:outline-violet-500 dark:border-zinc-700 dark:bg-zinc-900"
                />
              </>
            )}
            {attack && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100">
                <h3 className="font-semibold">How blockquilt handles it</h3>
                <p className="mt-1">{attack.defense}</p>
              </div>
            )}
          </section>

          <section aria-labelledby="result-title" className="flex min-w-0 flex-col gap-3">
            <h2 id="result-title" className="text-lg font-semibold">
              Rendered result
            </h2>
            <div
              ref={resultRef}
              className="rounded-xl border border-dashed border-zinc-300 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900"
            >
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

            <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="text-sm font-semibold">Safety checks (live DOM)</h3>
              <ul className="mt-2 space-y-1 text-sm">
                {checks.map((check) => (
                  <li key={check.label} className="flex gap-2">
                    <span aria-hidden="true">{check.ok ? "✅" : "❌"}</span>
                    <span>
                      <span className="sr-only">{check.ok ? "Passed: " : "Failed: "}</span>
                      {check.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
              <h3 className="text-sm font-semibold">Reported to onError ({errors.length})</h3>
              {errors.length === 0 && warnings.length === 0 && (
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                  Nothing reported. Hostile content was rendered as plain text.
                </p>
              )}
              <ul className="mt-2 space-y-1 font-mono text-xs">
                {errors.slice(0, 10).map((error, index) => (
                  <li key={index} className="break-words">
                    <span className="font-semibold">{error.code}</span> {error.path}:{" "}
                    {error.message.slice(0, 200)}
                  </li>
                ))}
                {warnings.slice(0, 5).map((warning) => (
                  <li key={warning} className="break-words">
                    <span className="font-semibold">GUARD</span> {warning}
                  </li>
                ))}
              </ul>
            </div>

            <ActionLog actions={actions} />
          </section>
        </div>
      </div>
    </div>
  );
}
