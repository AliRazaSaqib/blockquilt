"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { BlockQuiltAction } from "blockquilt";
import { ActionLog, type LoggedAction } from "./ActionLog";
import { AssistantMessage } from "./AssistantMessage";
import { Landing } from "./Landing";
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

export function Chat() {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [actions, setActions] = useState<LoggedAction[]>([]);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [model, setModel] = useState("");
  // Free AI requests left for this visitor (real models only), from the server.
  const [quota, setQuota] = useState<{
    remaining: number;
    limit: number;
    contact?: string;
  } | null>(null);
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

  // Follow new messages, but leave the landing page at the top on first load.
  useEffect(() => {
    if (messages.length === 0) return;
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
          quota?: { remaining: number; limit: number; contact?: string };
        } | null;
        if (detail?.quota) {
          setQuota({ remaining: 0, limit: detail.quota.limit, contact: detail.quota.contact });
        }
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

  const started = messages.length > 0;

  return (
    <div
      className={started ? "grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]" : "mx-auto max-w-5xl"}
    >
      <div className="flex min-h-[calc(100dvh-10rem)] flex-col">
        {!started ? (
          <Landing onPrompt={(prompt) => void send(prompt)} />
        ) : (
          <ol aria-label="Conversation" className="flex flex-1 flex-col gap-4 pb-4">
            {messages.map((message) => (
              <li key={message.id} className={message.role === "user" ? "flex justify-end" : ""}>
                {message.role === "user" ? (
                  <p className="max-w-[85%] rounded-2xl bg-violet-600 px-4 py-2.5 text-white dark:bg-violet-500 dark:text-violet-950">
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
            className="min-w-[10rem] flex-1 rounded-xl bg-transparent px-3 py-2 text-base outline-none placeholder:text-zinc-500 focus-visible:outline-2 focus-visible:outline-violet-500 dark:placeholder:text-zinc-400"
          />
          <button
            type="submit"
            disabled={pending || input.trim() === ""}
            className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500 disabled:opacity-50 dark:bg-violet-500 dark:text-violet-950 dark:hover:bg-violet-400"
          >
            Send
          </button>
          {quota && model !== "mock" && (
            <p role="status" className="w-full px-2 pb-1 text-xs text-zinc-500 dark:text-zinc-400">
              {quota.remaining > 0 ? (
                `${quota.remaining} of ${quota.limit} free AI requests left today (shared across all models). The Mock model is unlimited.`
              ) : (
                <>
                  Free AI requests used up for today. The Mock model is still unlimited.
                  {quota.contact && (
                    <>
                      {" "}
                      Need more?{" "}
                      <a
                        href={`mailto:${quota.contact}?subject=${encodeURIComponent("blockquilt demo: more requests")}`}
                        className="font-medium text-violet-700 underline dark:text-violet-300"
                      >
                        Email {quota.contact}
                      </a>
                    </>
                  )}
                </>
              )}
            </p>
          )}
        </form>
      </div>

      {started && <ActionLog actions={actions} className="h-fit lg:sticky lg:top-20" />}
    </div>
  );
}
