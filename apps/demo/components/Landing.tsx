"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { BlockQuilt } from "blockquilt";

/** Example prompts. Each one works in Mock mode, so the demo needs no API key. */
const examples = [
  {
    icon: "📊",
    title: "Sales dashboard",
    prompt: "Show quarterly sales as a chart and table",
    blocks: ["stats", "chart", "table"],
  },
  {
    icon: "📦",
    title: "Order tracking",
    prompt: "Where is my order?",
    blocks: ["keyvalue", "progress", "timeline"],
  },
  {
    icon: "🧑‍💻",
    title: "Code answer",
    prompt: "Write a Python script to rename photos",
    blocks: ["code", "alert"],
  },
  {
    icon: "🚀",
    title: "Launch plan",
    prompt: "Plan our mobile app launch",
    blocks: ["image", "timeline", "progress"],
  },
  {
    icon: "📝",
    title: "Signup form",
    prompt: "Create a signup form",
    blocks: ["form"],
  },
  {
    icon: "💳",
    title: "Pricing plans",
    prompt: "Compare 3 pricing plans",
    blocks: ["tabs", "card", "button"],
  },
];

/** A tiny real render for the "how it works" strip. */
const miniAnswer = {
  version: "1",
  blocks: [
    {
      type: "progress",
      title: "Q4 goals",
      items: [
        { label: "Revenue", value: 72, valueLabel: "$72k of $100k" },
        { label: "New customers", value: 38, max: 50, valueLabel: "38 of 50" },
      ],
    },
  ],
};

const miniJson = `{"type": "progress",
 "title": "Q4 goals",
 "items": [
  {"label": "Revenue",
   "value": 72,
   "valueLabel": "$72k of $100k"},
  …
 ]}`;

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <span className="grid size-6 place-items-center rounded-full bg-violet-600 text-xs text-white dark:bg-violet-400 dark:text-violet-950">
          {n}
        </span>
        {title}
      </p>
      <div className="min-h-0 flex-1">{children}</div>
    </li>
  );
}

function Feature({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <span
        aria-hidden="true"
        className="grid size-10 place-items-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300"
      >
        {icon}
      </span>
      <h3 className="mt-3 font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{children}</p>
    </li>
  );
}

const svg = "size-5 fill-none stroke-current";

function InstallChip() {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        void navigator.clipboard
          ?.writeText("npm install blockquilt zod")
          .then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          })
          .catch(() => {});
      }}
      className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 font-mono text-sm hover:border-violet-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 dark:border-zinc-700 dark:bg-zinc-900"
    >
      <span aria-hidden="true" className="text-zinc-400">
        $
      </span>
      npm install blockquilt zod
      <span className="ml-1 font-sans text-xs text-zinc-500" aria-live="polite">
        {copied ? "Copied" : "Copy"}
      </span>
    </button>
  );
}

/**
 * The chat's empty state: tells the story (what blockquilt is, how it works,
 * why it is safe) and offers one-click example prompts.
 */
export function Landing({ onPrompt }: { onPrompt: (prompt: string) => void }) {
  return (
    <div className="flex flex-col gap-16 pb-10 pt-6 sm:pt-10">
      {/* Hero */}
      <section className="relative text-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-10 -z-10 mx-auto h-64 max-w-3xl rounded-full bg-gradient-to-r from-violet-500/25 via-fuchsia-500/20 to-indigo-500/25 blur-3xl"
        />
        <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-medium text-violet-800 dark:border-violet-900 dark:bg-violet-950/60 dark:text-violet-200">
          Open source · MIT · 15 blocks · ~23 kB
        </p>
        <h1 className="mx-auto mt-5 max-w-3xl text-balance text-4xl font-bold tracking-tight sm:text-5xl">
          Let AI answer with{" "}
          <span className="bg-gradient-to-r from-violet-600 to-fuchsia-600 bg-clip-text text-transparent dark:from-violet-400 dark:to-fuchsia-400">
            real, safe UI
          </span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-pretty text-lg text-zinc-600 dark:text-zinc-400">
          The model streams JSON. blockquilt checks every block and renders accessible React
          components in your app: charts, tables, forms, code and more. No HTML, no scripts, no
          surprises.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <a
            href="#examples"
            className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-violet-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 dark:bg-violet-500 dark:text-violet-950 dark:hover:bg-violet-400"
          >
            Try a live example
          </a>
          <InstallChip />
        </div>
      </section>

      {/* How it works */}
      <section aria-labelledby="how-title">
        <h2 id="how-title" className="text-center text-2xl font-bold tracking-tight">
          How it works
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-sm text-zinc-600 dark:text-zinc-400">
          Your app sends the question with blockquilt&apos;s instructions. The model answers with
          data, never code, and blockquilt turns it into UI.
        </p>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          <Step n={1} title="Your user asks">
            <p className="ml-auto w-fit max-w-full rounded-2xl rounded-br-sm bg-violet-600 px-4 py-2 text-sm text-white dark:bg-violet-500 dark:text-violet-950">
              How close are we to our Q4 goals?
            </p>
          </Step>
          <Step n={2} title="The model writes JSON">
            <pre className="overflow-x-auto rounded-xl bg-zinc-950 p-3 font-mono text-xs leading-5 text-emerald-300">
              {miniJson}
            </pre>
          </Step>
          <Step n={3} title="blockquilt renders UI">
            <BlockQuilt blocks={miniAnswer} completionMessage={false} />
          </Step>
        </ol>
      </section>

      {/* Examples */}
      <section id="examples" aria-labelledby="examples-title" className="scroll-mt-24">
        <h2 id="examples-title" className="text-center text-2xl font-bold tracking-tight">
          Try it now
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-sm text-zinc-600 dark:text-zinc-400">
          Pick an example, or type your own question below. Each answer streams in block by block.
        </p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {examples.map((example) => (
            <li key={example.title}>
              <button
                type="button"
                onClick={() => onPrompt(example.prompt)}
                className="group flex h-full w-full flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-violet-400 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 motion-reduce:transition-none motion-reduce:hover:translate-y-0 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-violet-500"
              >
                <span className="flex items-center gap-3">
                  <span aria-hidden="true" className="text-2xl">
                    {example.icon}
                  </span>
                  <span className="font-semibold">{example.title}</span>
                </span>
                <span className="text-sm text-zinc-600 dark:text-zinc-400">“{example.prompt}”</span>
                <span className="mt-auto flex flex-wrap gap-1.5">
                  <span className="sr-only">Blocks used:</span>
                  {example.blocks.map((block) => (
                    <span
                      key={block}
                      className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                    >
                      {block}
                    </span>
                  ))}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* Why */}
      <section aria-labelledby="why-title">
        <h2 id="why-title" className="text-center text-2xl font-bold tracking-tight">
          Why teams choose blockquilt
        </h2>
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          <Feature
            title="Safe by default"
            icon={
              <svg viewBox="0 0 24 24" className={svg} strokeWidth={2}>
                <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            }
          >
            A tricked model can&apos;t inject HTML or scripts, restyle your app or leak data through
            links and images.{" "}
            <Link
              href="/security"
              className="font-medium text-violet-700 underline dark:text-violet-300"
            >
              See it blocked live
            </Link>
          </Feature>
          <Feature
            title="Accessible out of the box"
            icon={
              <svg viewBox="0 0 24 24" className={svg} strokeWidth={2}>
                <circle cx="12" cy="4.5" r="1.5" />
                <path d="M5 8l7 1 7-1M12 9v5l-3 6M12 14l3 6" />
              </svg>
            }
          >
            Labelled forms, keyboard support, charts with text summaries. Every block is tested with
            axe.
          </Feature>
          <Feature
            title="Any model, streaming"
            icon={
              <svg viewBox="0 0 24 24" className={svg} strokeWidth={2}>
                <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
              </svg>
            }
          >
            Works with OpenAI, Claude, Gemini or a local model. Blocks appear one by one as the
            answer streams in.{" "}
            <Link
              href="/gallery"
              className="font-medium text-violet-700 underline dark:text-violet-300"
            >
              Browse all 15 blocks
            </Link>
          </Feature>
        </ul>
      </section>
    </div>
  );
}
