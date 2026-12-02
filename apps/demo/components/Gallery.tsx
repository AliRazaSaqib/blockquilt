"use client";

import { useMemo, useState } from "react";
import { BlockQuilt, parseBlocks } from "blockquilt";
import { galleryExamples } from "@/lib/gallery-examples";
import { DEMO_IMAGE_HOSTS } from "@/lib/image-hosts";

const toJson = (index: number) =>
  JSON.stringify({ version: "1", blocks: galleryExamples[index]?.blocks ?? [] }, null, 2);

/** Live JSON editor on the left, rendered blocks on the right. */
export function Gallery() {
  const [selected, setSelected] = useState(0);
  const [text, setText] = useState(() => toJson(0));
  const result = useMemo(() => parseBlocks(text), [text]);
  const example = galleryExamples[selected];

  function choose(index: number) {
    setSelected(index);
    setText(toJson(index));
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Block gallery</h1>
        <p className="max-w-2xl text-zinc-600 dark:text-zinc-400">
          Every built-in block, editable live. Break the JSON on purpose to see validation messages
          and the development fallback.
        </p>
      </header>

      <nav aria-label="Block types">
        <ul className="flex flex-wrap gap-2">
          {galleryExamples.map((item, index) => (
            <li key={item.type}>
              <button
                type="button"
                aria-pressed={index === selected}
                onClick={() => choose(index)}
                className={`rounded-full border px-3 py-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 ${
                  index === selected
                    ? "border-violet-600 bg-violet-600 text-white dark:border-violet-400 dark:bg-violet-400 dark:text-violet-950"
                    : "border-zinc-300 bg-white hover:border-violet-400 dark:border-zinc-700 dark:bg-zinc-900"
                }`}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="editor-title" className="flex min-w-0 flex-col gap-2">
          <div className="flex items-center justify-between">
            <h2 id="editor-title" className="text-sm font-semibold">
              JSON
            </h2>
            <button
              type="button"
              onClick={() => setText(toJson(selected))}
              className="rounded-md px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-violet-500 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              Reset
            </button>
          </div>
          <label htmlFor="json-editor" className="sr-only">
            JSON for the {example?.label} example
          </label>
          <textarea
            id="json-editor"
            value={text}
            onChange={(event) => setText(event.target.value)}
            spellCheck={false}
            aria-describedby="validation-status"
            className="min-h-[28rem] w-full resize-y rounded-xl border border-zinc-300 bg-white p-4 font-mono text-xs leading-5 focus-visible:outline-2 focus-visible:outline-violet-500 dark:border-zinc-700 dark:bg-zinc-900"
          />
          <div id="validation-status" role="status" aria-live="polite" className="text-sm">
            {result.success ? (
              <p className="text-emerald-700 dark:text-emerald-300">✓ Valid blockquilt document</p>
            ) : (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                <p className="font-medium">{result.error.code}</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 font-mono text-xs">
                  {(result.error.issues.length > 0
                    ? result.error.issues
                    : [{ path: result.error.path, message: result.error.message }]
                  )
                    .slice(0, 8)
                    .map((issue, index) => (
                      <li key={index}>
                        {issue.path}: {issue.message}
                      </li>
                    ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        <section aria-labelledby="preview-title" className="flex min-w-0 flex-col gap-2">
          <h2 id="preview-title" className="text-sm font-semibold">
            Rendered output
          </h2>
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-4 sm:p-6 dark:border-zinc-700 dark:bg-zinc-900">
            <BlockQuilt
              blocks={text}
              imageHosts={DEMO_IMAGE_HOSTS}
              devWarnings
              onError={() => {}}
              onAction={(action) => console.info("action", action)}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
