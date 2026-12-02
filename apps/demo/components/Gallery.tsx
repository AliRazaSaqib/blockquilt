"use client";

import { useMemo, useState } from "react";
import { BlockQuilt, parseBlocks } from "blockquilt";
import { galleryExamples } from "@/lib/gallery-examples";
import { DEMO_IMAGE_HOSTS } from "@/lib/image-hosts";

const toJson = (index: number) =>
  JSON.stringify({ version: "1", blocks: galleryExamples[index]?.blocks ?? [] }, null, 2);

/** Sidebar groups and a one-line description per block type. */
const groups: Array<{ name: string; types: string[] }> = [
  { name: "Content", types: ["text", "list", "code", "image", "alert"] },
  { name: "Data", types: ["table", "chart", "stats", "progress", "keyvalue", "timeline"] },
  { name: "Layout", types: ["card", "tabs"] },
  { name: "Interactive", types: ["form", "button"] },
];

const descriptions: Record<string, string> = {
  text: "Headings, paragraphs and captions, with optional safe inline markdown.",
  list: "Bulleted or numbered lists.",
  code: "Source code with a copy button. Shown as text, never run.",
  image: "https images with required alt text. Only hosts your app allows are loaded.",
  alert: "Callouts for information, success, warnings and errors.",
  table: "Data tables with a caption and column alignment.",
  chart: "Bar, line and pie charts with a text summary and a data table.",
  stats: "A row of key metrics with trends.",
  progress: "Progress bars toward goals, budgets or targets.",
  keyvalue: "Labelled facts such as order details, specs or a profile.",
  timeline: "Dated events for roadmaps, histories and tracking.",
  card: "A titled container for other blocks, with footer actions.",
  tabs: "Keyboard-accessible tabs that hold other blocks.",
  form: "Accessible forms with validation. Submits go to your app, never to a URL.",
  button: "Buttons that send an event to your app. They never run code.",
};

/** Grouped block list on the left; preview and live JSON editor on the right. */
export function Gallery() {
  const [selected, setSelected] = useState(0);
  const [text, setText] = useState(() => toJson(0));
  const result = useMemo(() => parseBlocks(text), [text]);
  const example = galleryExamples[selected];
  const indexOf = (type: string) => galleryExamples.findIndex((item) => item.type === type);
  const edited = text !== toJson(selected);

  function choose(index: number) {
    setSelected(index);
    setText(toJson(index));
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="max-w-3xl space-y-2">
        <p className="text-sm font-medium text-violet-700 dark:text-violet-300">
          {galleryExamples.length} built-in blocks
        </p>
        <h1 className="text-3xl font-bold tracking-tight">Block gallery</h1>
        <p className="text-zinc-600 dark:text-zinc-400">
          This is exactly what a model can send. Pick a block, then edit its JSON: the preview
          updates as you type, and mistakes show the same validation messages your app gets.
        </p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Block types" className="lg:sticky lg:top-20 lg:h-fit">
          <div className="flex gap-6 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
            {groups.map((group) => (
              <div key={group.name} className="shrink-0">
                <h2 className="mb-1.5 px-2 text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {group.name}
                </h2>
                <ul className="flex gap-1 lg:flex-col">
                  {group.types.map((type) => {
                    const index = indexOf(type);
                    const item = galleryExamples[index];
                    if (!item) return null;
                    const active = index === selected;
                    return (
                      <li key={type}>
                        <button
                          type="button"
                          aria-current={active ? "true" : undefined}
                          onClick={() => choose(index)}
                          className={`w-full whitespace-nowrap rounded-lg px-2.5 py-1.5 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 ${
                            active
                              ? "bg-violet-600 text-white dark:bg-violet-500 dark:text-violet-950"
                              : "text-zinc-700 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          }`}
                        >
                          {item.label}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        <div className="flex min-w-0 flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-xl font-semibold">
                {example?.label}
                <code className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {example?.type}
                </code>
              </h2>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                {example ? descriptions[example.type] : null}
              </p>
            </div>
            <span
              id="validation-badge"
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                result.success
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                  : "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200"
              }`}
            >
              <span aria-hidden="true">{result.success ? "●" : "▲"}</span>
              {result.success ? "Valid document" : `${result.error.code}`}
            </span>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <section
              aria-labelledby="preview-title"
              className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex items-center gap-2 border-b border-zinc-200 px-4 py-2.5 dark:border-zinc-800">
                <span aria-hidden="true" className="flex gap-1.5">
                  <span className="size-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                  <span className="size-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                  <span className="size-2.5 rounded-full bg-zinc-300 dark:bg-zinc-700" />
                </span>
                <h3
                  id="preview-title"
                  className="text-xs font-medium text-zinc-500 dark:text-zinc-400"
                >
                  Preview
                </h3>
              </div>
              <div className="flex-1 bg-zinc-50/60 p-4 sm:p-6 dark:bg-zinc-950/40">
                <BlockQuilt
                  blocks={text}
                  imageHosts={DEMO_IMAGE_HOSTS}
                  devWarnings
                  onError={() => {}}
                  onAction={(action) => console.info("action", action)}
                />
              </div>
            </section>

            <section
              aria-labelledby="editor-title"
              className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-950 shadow-sm dark:border-zinc-800"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2">
                <h3 id="editor-title" className="font-mono text-xs text-zinc-400">
                  document.json
                </h3>
                <button
                  type="button"
                  onClick={() => setText(toJson(selected))}
                  disabled={!edited}
                  className="rounded-md px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800 focus-visible:outline-2 focus-visible:outline-violet-400 disabled:opacity-40"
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
                className="min-h-[26rem] w-full flex-1 resize-y bg-transparent p-4 font-mono text-xs leading-5 text-emerald-300 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500"
              />
            </section>
          </div>

          <div id="validation-status" role="status" aria-live="polite" className="text-sm">
            {result.success ? (
              <p className="text-zinc-600 dark:text-zinc-400">
                Tip: break the JSON on purpose (delete a bracket, misspell a type) to see what your
                app receives.
              </p>
            ) : (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                <p className="font-medium">
                  {result.error.code}: this is what <code>parseBlocks</code> reports
                </p>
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
        </div>
      </div>
    </div>
  );
}
