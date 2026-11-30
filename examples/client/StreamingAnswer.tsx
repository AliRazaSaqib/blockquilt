"use client";

/**
 * Provider-agnostic client for every adapter in this folder: POST a prompt,
 * pass the streaming response body to useBlockQuiltStream, render with
 * <BlockQuilt />. Swap `endpoint` to switch providers.
 */
import { useState, type FormEvent } from "react";
import { BlockQuilt, useBlockQuiltStream, type BlockQuiltAction } from "blockquilt";

export function StreamingAnswer({ endpoint = "/api/ui" }: { endpoint?: string }) {
  const [body, setBody] = useState<ReadableStream<Uint8Array> | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const stream = useBlockQuiltStream(body);

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = new FormData(event.currentTarget).get("prompt");
    setRequestError(null);
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt }),
    });
    if (!response.ok || !response.body) {
      setRequestError(`Request failed (${response.status})`);
      return;
    }
    setBody(response.body);
  }

  function onAction(action: BlockQuiltAction) {
    // The host decides what every action does. The model can only name one.
    console.log("action", action.actionId, action.payload);
  }

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={ask} className="flex gap-2">
        <label htmlFor="prompt" className="sr-only">
          Prompt
        </label>
        <input id="prompt" name="prompt" required className="flex-1 rounded border px-3 py-2" />
        <button type="submit" className="rounded bg-black px-4 py-2 text-white">
          Ask
        </button>
      </form>
      {requestError && <p role="alert">{requestError}</p>}
      {stream.error && <p role="alert">{stream.error.message}</p>}
      <BlockQuilt
        blocks={stream.blocks}
        pending={stream.pending}
        isStreaming={stream.isStreaming}
        onAction={onAction}
        onError={(error) => console.warn(error)}
      />
    </div>
  );
}
