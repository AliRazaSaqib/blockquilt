"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { BlockQuiltAction } from "blockquilt";
import { ActionLog, type LoggedAction } from "./ActionLog";
import { AssistantMessage } from "./AssistantMessage";
import { ModelPicker, type ModelInfo } from "./ModelPicker";

const MODEL_STORAGE_KEY = "bq-model";

type Message =
  | { id: number; role: "user"; text: string }
  | {
      id: number;
      role: "assistant";
      body: ReadableStream<Uint8Array> | null;
      model?: string;
      error?: string;
    };

const examplePrompts = [
  "Show quarterly sales as a chart and table",
  "Create a signup form",
  "Compare 3 pricing plans",
];

export function Chat() {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [actions, setActions] = useState<LoggedAction[]>([]);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [model, setModel] = useState("");
  // Free AI requests left for this visitor (real models only), from the server.
  const [quota, setQuota] = useState<{ remaining: number; limit: number } | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  // Load the server's model allowlist and restore the last choice if it is still available.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/models")
      .then((response) => response.json() as Promise<{ models: ModelInfo[]; defaultId: string }>)
      .then(({ models: list, defaultId }) => {
        if (cancelled) return;
        let saved: string | null = null;
        try {
          saved = localStorage.getItem(MODEL_STORAGE_KEY);
        } catch {
          // Storage unavailable (private mode): fall back to the server default.
        }
        const restored = list.find((m) => m.id === saved && m.available);
        setModels(list);
        setModel(restored?.id ?? defaultId);
      })
      .catch(() => {
        if (!cancelled) setModel("mock");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function chooseModel(id: string) {
    setModel(id);
    try {
      localStorage.setItem(MODEL_STORAGE_KEY, id);
    } catch {
      // Not persisted; the choice still applies for this session.
    }
  }

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  async function send(prompt: string) {
    const text = prompt.trim();
    if (!text || pending) return;
    const userId = nextId.current++;
    const assistantId = nextId.current++;
    setMessages((prev) => [
      ...prev,
      { id: userId, role: "user", text },
      { id: assistantId, role: "assistant", body: null },
    ]);
    setInput("");
    setPending(true);

    const update = (patch: Partial<Extract<Message, { role: "assistant" }>>) =>
      setMessages((prev) =>
        prev.map((m) => (m.id === assistantId && m.role === "assistant" ? { ...m, ...patch } : m)),
      );

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt: text, model: model || undefined }),
      });
      if (!response.ok || !response.body) {
        const detail = (await response.json().catch(() => null)) as {
          error?: string;
          quota?: { remaining: number; limit: number };
        } | null;
        if (detail?.quota) setQuota({ remaining: 0, limit: detail.quota.limit });
        update({ error: detail?.error ?? `Request failed (${response.status}).` });
      } else {
        const remaining = response.headers.get("x-demo-quota-remaining");
        const limit = response.headers.get("x-demo-quota-limit");
        if (remaining !== null && limit !== null) {
          setQuota({ remaining: Number(remaining), limit: Number(limit) });
        }
        update({
          body: response.body,
          model: response.headers.get("x-blockquilt-model") ?? undefined,
        });
      }
    } catch {
      update({ error: "Network error. Is the dev server running?" });
    } finally {
      setPending(false);
    }
  }

  function onAction(action: BlockQuiltAction) {
    setActions((prev) => [{ ...action, at: Date.now() + Math.random() }, ...prev].slice(0, 30));
    // The host decides what an action does. Here, one is wired to navigation.
    if (action.actionId === "open-security-playground") router.push("/security");
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(input);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="flex min-h-[calc(100dvh-10rem)] flex-col">
        {messages.length === 0 ? (
          <section className="flex flex-1 flex-col items-center justify-center gap-6 py-12 text-center">
            <div className="space-y-3">
              <p className="text-sm font-medium text-indigo-700 dark:text-indigo-300">
                Generative UI, without the risk
              </p>
              <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">
                The safe and accessible generative UI kit
              </h1>
              <p className="mx-auto max-w-xl text-pretty text-zinc-600 dark:text-zinc-400">
                Ask for something visual. The model streams JSON, and blockquilt validates every
                block and renders accessible React components. No HTML, no scripts, no surprises.
              </p>
            </div>
            <ul className="flex flex-wrap justify-center gap-2" aria-label="Example prompts">
              {examplePrompts.map((prompt) => (
                <li key={prompt}>
                  <button
                    type="button"
                    onClick={() => void send(prompt)}
                    className="rounded-full border border-zinc-300 bg-white px-4 py-2 text-sm hover:border-indigo-400 hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-indigo-500 dark:hover:bg-indigo-950"
                  >
                    {prompt}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <ol aria-label="Conversation" className="flex flex-1 flex-col gap-4 pb-4">
            {messages.map((message) => (
              <li key={message.id} className={message.role === "user" ? "flex justify-end" : ""}>
                {message.role === "user" ? (
                  <p className="max-w-[85%] rounded-2xl bg-indigo-600 px-4 py-2.5 text-white dark:bg-indigo-500 dark:text-indigo-950">
                    <span className="sr-only">You: </span>
                    {message.text}
                  </p>
                ) : (
                  <AssistantMessage
                    body={message.body}
                    model={message.model}
                    requestError={message.error}
                    onAction={onAction}
                  />
                )}
              </li>
            ))}
          </ol>
        )}
        <div ref={endRef} />

        <form
          onSubmit={onSubmit}
          className="sticky bottom-4 mt-2 flex flex-wrap gap-2 rounded-2xl border border-zinc-200 bg-white p-2 shadow-lg dark:border-zinc-800 dark:bg-zinc-900"
        >
          <ModelPicker models={models} value={model} onChange={chooseModel} disabled={pending} />
          <label htmlFor="chat-input" className="sr-only">
            Message
          </label>
          <input
            id="chat-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask for a chart, a form, a comparison…"
            autoComplete="off"
            maxLength={2000}
            className="min-w-[10rem] flex-1 rounded-xl bg-transparent px-3 py-2 text-base outline-none placeholder:text-zinc-500 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:placeholder:text-zinc-400"
          />
          <button
            type="submit"
            disabled={pending || input.trim() === ""}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 disabled:opacity-50 dark:bg-indigo-500 dark:text-indigo-950 dark:hover:bg-indigo-400"
          >
            Send
          </button>
          {quota && model !== "mock" && (
            <p role="status" className="w-full px-2 pb-1 text-xs text-zinc-500 dark:text-zinc-400">
              {quota.remaining > 0
                ? `${quota.remaining} of ${quota.limit} free AI requests left today. The Mock model is unlimited.`
                : "Free AI requests used up for today. The Mock model is still unlimited."}
            </p>
          )}
        </form>
      </div>

      <ActionLog actions={actions} className="h-fit lg:sticky lg:top-20" />
    </div>
  );
}
