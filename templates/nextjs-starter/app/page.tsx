"use client";

import { useState, type FormEvent } from "react";
import { BlockQuilt, useBlockQuiltStream, type BlockQuiltAction } from "blockquilt";

export default function ChatPage() {
  const [input, setInput] = useState("");
  const [question, setQuestion] = useState<string | null>(null);
  const [body, setBody] = useState<ReadableStream<Uint8Array> | null>(null);
  const stream = useBlockQuiltStream(body);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = input.trim();
    if (!prompt) return;
    setQuestion(prompt);
    setInput("");
    setBody(null);
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt }),
    });
    if (response.ok && response.body) setBody(response.body);
  }

  function onAction(action: BlockQuiltAction) {
    // Your app decides what actions do. The model can only name them.
    alert(`Action "${action.actionId}" received:\n${JSON.stringify(action.payload, null, 2)}`);
  }

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-10">
      <h1 className="text-2xl font-bold tracking-tight">blockquilt starter</h1>

      {question && (
        <p className="self-end rounded-2xl bg-indigo-600 px-4 py-2 text-white">
          <span className="sr-only">You: </span>
          {question}
        </p>
      )}

      {question && (
        <section
          aria-label="Assistant response"
          className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <BlockQuilt
            blocks={stream.blocks}
            pending={stream.pending ?? (body ? null : { type: "text" })}
            isStreaming={stream.isStreaming || body === null}
            onAction={onAction}
          />
          {stream.error && <p role="alert">{stream.error.message}</p>}
        </section>
      )}

      <form onSubmit={onSubmit} className="flex gap-2">
        <label htmlFor="prompt" className="sr-only">
          Message
        </label>
        <input
          id="prompt"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask anything…"
          className="flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
        <button
          type="submit"
          className="rounded-xl bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700"
        >
          Send
        </button>
      </form>
    </main>
  );
}
