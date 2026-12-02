"use client";

import { BlockQuilt, BlockSkeleton, useBlockQuiltStream, type BlockQuiltAction } from "blockquilt";
import { DEMO_IMAGE_HOSTS } from "@/lib/image-hosts";

interface Props {
  body: ReadableStream<Uint8Array> | null;
  model?: string;
  requestError?: string;
  onAction: (action: BlockQuiltAction) => void;
}

/** One assistant turn: streams model JSON and renders it with blockquilt. */
export function AssistantMessage({ body, model, requestError, onAction }: Props) {
  const stream = useBlockQuiltStream(body);
  const waiting = body === null && !requestError;

  return (
    <article
      aria-label="Assistant response"
      aria-busy={waiting || stream.isStreaming}
      className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="mb-3 flex items-center gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-400">
        <span>Assistant</span>
        {model && (
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] uppercase tracking-wide dark:bg-zinc-800">
            {model}
          </span>
        )}
      </div>

      {waiting && <BlockSkeleton type="text" />}
      {requestError && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {requestError}
        </p>
      )}

      <BlockQuilt
        blocks={stream.blocks}
        imageHosts={DEMO_IMAGE_HOSTS}
        pending={stream.pending}
        isStreaming={stream.isStreaming}
        onAction={onAction}
        onError={(error) => console.warn("[blockquilt]", error.code, error.path, error.message)}
      />

      {stream.error && (
        <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">
          {stream.error.message}
        </p>
      )}
    </article>
  );
}
