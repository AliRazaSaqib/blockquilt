import { useEffect, useMemo, useRef, useState } from "react";
import { createError, type BlockQuiltError } from "../errors";
import type { PendingBlock } from "../renderer/BlockQuilt";
import { parseStreamingBlocks } from "./stream-blocks";

/**
 * What `useBlockQuiltStream` can consume:
 * - a string that grows over time (e.g. a chat message from `useChat`)
 * - an async iterable of text or byte chunks
 * - a `ReadableStream` of text or bytes (e.g. `fetch(...).body`)
 */
export type BlockQuiltStreamSource =
  | string
  | AsyncIterable<string | Uint8Array>
  | ReadableStream<string | Uint8Array>
  | null
  | undefined;

export interface UseBlockQuiltStreamOptions {
  /**
   * For string sources: whether the string is final. Defaults to "the JSON
   * root is closed". Pass `false` while your transport is still streaming
   * and `true` when it ends.
   */
  done?: boolean;
}

export interface BlockQuiltStreamState {
  /** Fully streamed blocks, ready for `<BlockQuilt blocks={...} />`. */
  blocks: unknown[];
  /** The block currently streaming in (for skeletons), or null. */
  pending: PendingBlock | null;
  /** True when the stream has finished. */
  isComplete: boolean;
  /** True while tokens are still expected. */
  isStreaming: boolean;
  /** Malformed JSON, a truncated stream or a transport error. */
  error: BlockQuiltError | null;
  /** The raw text received so far. */
  text: string;
}

function isReadableStream(value: unknown): value is ReadableStream<string | Uint8Array> {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as ReadableStream).getReader === "function"
  );
}

async function* iterate(
  source: AsyncIterable<string | Uint8Array> | ReadableStream<string | Uint8Array>,
): AsyncGenerator<string | Uint8Array> {
  if (!isReadableStream(source)) {
    yield* source;
    return;
  }
  const reader = source.getReader();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      yield value;
    }
  } finally {
    reader.releaseLock();
  }
}

interface ConsumerState {
  text: string;
  done: boolean;
  failure: string | null;
}

/**
 * Reads a stream exactly once and shares its accumulated state with any
 * number of subscribers. Streams and async generators can only be consumed
 * once, and React StrictMode mounts effects twice in development, so the
 * consumer is cached per source object.
 */
class StreamConsumer {
  state: ConsumerState = { text: "", done: false, failure: null };
  private listeners = new Set<(state: ConsumerState) => void>();

  constructor(source: AsyncIterable<string | Uint8Array> | ReadableStream<string | Uint8Array>) {
    void this.run(source);
  }

  subscribe(listener: (state: ConsumerState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(next: ConsumerState) {
    this.state = next;
    for (const listener of this.listeners) listener(next);
  }

  private async run(
    source: AsyncIterable<string | Uint8Array> | ReadableStream<string | Uint8Array>,
  ) {
    const decoder = new TextDecoder();
    try {
      for await (const chunk of iterate(source)) {
        const text = typeof chunk === "string" ? chunk : decoder.decode(chunk, { stream: true });
        if (text) this.emit({ ...this.state, text: this.state.text + text });
      }
      this.emit({ text: this.state.text + decoder.decode(), done: true, failure: null });
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      this.emit({ ...this.state, done: true, failure: message });
    }
  }
}

const consumers = new WeakMap<object, StreamConsumer>();

function consumerFor(
  source: AsyncIterable<string | Uint8Array> | ReadableStream<string | Uint8Array>,
): StreamConsumer {
  let consumer = consumers.get(source);
  if (!consumer) {
    consumer = new StreamConsumer(source);
    consumers.set(source, consumer);
  }
  return consumer;
}

const IDLE: ConsumerState = { text: "", done: false, failure: null };

/**
 * Progressively renders LLM output as it streams.
 *
 * ```tsx
 * const stream = useBlockQuiltStream(response.body);
 * <BlockQuilt blocks={stream.blocks} pending={stream.pending} isStreaming={stream.isStreaming} />
 * ```
 *
 * Only blocks whose JSON is closed are returned, so a block never renders in
 * a half-finished state; the in-progress block is reported as `pending` so
 * you can show a skeleton. Finished blocks keep the same object identity
 * across updates, so React does not re-render them on every token.
 */
export function useBlockQuiltStream(
  source: BlockQuiltStreamSource,
  options: UseBlockQuiltStreamOptions = {},
): BlockQuiltStreamState {
  const isString = typeof source === "string";
  const [streamed, setStreamed] = useState<ConsumerState>(IDLE);

  useEffect(() => {
    if (source === null || source === undefined || typeof source === "string") {
      setStreamed(IDLE);
      return;
    }
    return consumerFor(source).subscribe(setStreamed);
  }, [source]);

  const text = isString ? source : source ? streamed.text : "";
  const snapshot = useMemo(() => parseStreamingBlocks(text), [text]);

  // Keep finished blocks referentially stable across re-parses.
  const cache = useRef<{ json: string[]; blocks: unknown[] }>({ json: [], blocks: [] });
  const blocks = useMemo(() => {
    const previous = cache.current;
    const json = snapshot.blocks.map((block) => JSON.stringify(block));
    const stable = snapshot.blocks.map((block, index) =>
      previous.json[index] === json[index] ? previous.blocks[index] : block,
    );
    cache.current = { json, blocks: stable };
    return stable;
  }, [snapshot]);

  const isComplete = isString
    ? (options.done ?? snapshot.complete)
    : source
      ? streamed.done
      : false;
  const isStreaming = source !== null && source !== undefined && !isComplete;

  const error = useMemo<BlockQuiltError | null>(() => {
    if (!isString && streamed.failure) {
      return createError("INVALID_INPUT", `Stream failed: ${streamed.failure}`);
    }
    if (snapshot.error)
      return createError("INVALID_JSON", `Streamed JSON is invalid: ${snapshot.error}`);
    if (isComplete && !snapshot.complete) {
      return createError("INVALID_JSON", "The stream ended before the JSON document was complete.");
    }
    return null;
  }, [isString, streamed.failure, snapshot, isComplete]);

  return {
    blocks,
    pending: isStreaming ? snapshot.pending : null,
    isComplete,
    isStreaming,
    error,
    text,
  };
}
