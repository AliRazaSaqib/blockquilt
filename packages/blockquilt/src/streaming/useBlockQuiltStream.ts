import { useEffect, useMemo, useRef, useState } from "react";
import { createError, type BlockQuiltError } from "../errors";
import { LIMITS } from "../schema/limits";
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
  /**
   * Maximum characters accepted from the stream (default 512,000, like
   * `parseBlocks`). Longer output stops the stream and reports INPUT_LIMIT;
   * blocks finished before the limit stay visible.
   */
  maxInputLength?: number;
  /**
   * Cancels reading the stream when aborted, for example from a "Stop"
   * button. Blocks finished so far stay visible and `isComplete` becomes true.
   */
  signal?: AbortSignal;
}

export interface BlockQuiltStreamState {
  /** Fully streamed blocks, ready for `<BlockQuilt blocks={...} />`. */
  blocks: unknown[];
  /** The block currently streaming in (for skeletons), or null. */
  pending: PendingBlock | null;
  /** True when the stream has finished (or was stopped). */
  isComplete: boolean;
  /** True while tokens are still expected. */
  isStreaming: boolean;
  /** Malformed JSON, a truncated or oversized stream, or a transport error. */
  error: BlockQuiltError | null;
  /** The raw text received so far. */
  text: string;
}

type StreamSource = AsyncIterable<string | Uint8Array> | ReadableStream<string | Uint8Array>;

function isReadableStream(value: unknown): value is ReadableStream<string | Uint8Array> {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as ReadableStream).getReader === "function"
  );
}

interface ConsumerState {
  text: string;
  done: boolean;
  /** Why the stream ended early: a transport error, the size limit or a stop. */
  failure: { code: "INPUT_LIMIT" | "INVALID_INPUT"; message: string } | null;
  aborted: boolean;
}

const IDLE: ConsumerState = { text: "", done: false, failure: null, aborted: false };

/** Runs `callback` before the next paint (or soon, outside the browser). */
const nextFrame = (callback: () => void) =>
  typeof requestAnimationFrame === "function"
    ? requestAnimationFrame(callback)
    : setTimeout(callback, 16);

/**
 * Reads a stream exactly once and shares its accumulated state with any
 * number of subscribers. Streams and async generators can only be consumed
 * once, and React StrictMode mounts effects twice in development, so the
 * consumer is cached per source object.
 *
 * - Updates are batched to one per animation frame, so a fast stream does not
 *   re-render (and re-parse) on every chunk.
 * - When the last subscriber unmounts, or `stop()` is called, the underlying
 *   reader is cancelled, which also aborts the network request.
 */
class StreamConsumer {
  state: ConsumerState = IDLE;
  private listeners = new Set<(state: ConsumerState) => void>();
  private cancelSource: (() => void) | undefined;
  private scheduled = false;

  constructor(
    source: StreamSource,
    private readonly maxLength: number,
  ) {
    void this.run(source);
  }

  subscribe(listener: (state: ConsumerState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
      // Deferred, so StrictMode's unmount/remount does not cancel the stream.
      setTimeout(() => {
        if (this.listeners.size === 0) this.stop();
      }, 0);
    };
  }

  /** Stops reading. Text received so far is kept. */
  stop() {
    if (this.state.done) return;
    this.finish({ ...this.state, done: true, aborted: true });
  }

  private finish(next: ConsumerState) {
    this.cancelSource?.();
    this.cancelSource = undefined;
    this.state = next;
    this.flush();
  }

  private flush() {
    this.scheduled = false;
    for (const listener of this.listeners) listener(this.state);
  }

  private append(text: string) {
    this.state = { ...this.state, text: this.state.text + text };
    if (this.state.text.length > this.maxLength) {
      this.finish({
        ...this.state,
        done: true,
        failure: {
          code: "INPUT_LIMIT",
          message: `Streamed response is too large (more than ${this.maxLength} characters).`,
        },
      });
      return;
    }
    if (!this.scheduled) {
      this.scheduled = true;
      nextFrame(() => {
        if (this.scheduled) this.flush();
      });
    }
  }

  private async run(source: StreamSource) {
    const decoder = new TextDecoder();
    const decode = (chunk: string | Uint8Array) =>
      typeof chunk === "string" ? chunk : decoder.decode(chunk, { stream: true });
    try {
      if (isReadableStream(source)) {
        const reader = source.getReader();
        this.cancelSource = () => void reader.cancel().catch(() => {});
        for (;;) {
          const { done, value } = await reader.read();
          if (done || this.state.done) break;
          this.append(decode(value));
        }
      } else {
        const iterator = source[Symbol.asyncIterator]();
        this.cancelSource = () => void iterator.return?.()?.catch(() => {});
        for (;;) {
          const { done, value } = await iterator.next();
          if (done || this.state.done) break;
          this.append(decode(value));
        }
      }
      if (!this.state.done) {
        this.finish({ ...this.state, text: this.state.text + decoder.decode(), done: true });
      }
    } catch (cause) {
      if (this.state.done) return; // cancelled by us
      const message = cause instanceof Error ? cause.message : String(cause);
      const aborted = cause instanceof Error && cause.name === "AbortError";
      this.finish({
        ...this.state,
        done: true,
        aborted,
        failure: aborted ? null : { code: "INVALID_INPUT", message: `Stream failed: ${message}` },
      });
    }
  }
}

const consumers = new WeakMap<object, StreamConsumer>();

function consumerFor(source: StreamSource, maxLength: number): StreamConsumer {
  let consumer = consumers.get(source);
  if (!consumer) {
    consumer = new StreamConsumer(source, maxLength);
    consumers.set(source, consumer);
  }
  return consumer;
}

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
 *
 * Unmounting the component (or aborting `options.signal`) cancels the stream.
 */
export function useBlockQuiltStream(
  source: BlockQuiltStreamSource,
  options: UseBlockQuiltStreamOptions = {},
): BlockQuiltStreamState {
  const isString = typeof source === "string";
  const maxLength = options.maxInputLength ?? LIMITS.maxInputLength;
  const { signal } = options;
  // Tagged with its source, so a new source never shows the old stream's text.
  const [streamed, setStreamed] = useState<{ source: unknown; state: ConsumerState }>({
    source: undefined,
    state: IDLE,
  });

  useEffect(() => {
    if (source === null || source === undefined || typeof source === "string") return;
    const consumer = consumerFor(source, maxLength);
    const stop = () => consumer.stop();
    if (signal?.aborted) stop();
    signal?.addEventListener("abort", stop);
    const unsubscribe = consumer.subscribe((state) => setStreamed({ source, state }));
    return () => {
      signal?.removeEventListener("abort", stop);
      unsubscribe();
    };
  }, [source, maxLength, signal]);

  const consumed = !isString && source && streamed.source === source ? streamed.state : IDLE;
  const rawText = isString ? source : consumed.text;
  const tooLong = rawText.length > maxLength;
  const text = tooLong ? rawText.slice(0, maxLength) : rawText;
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
    ? (options.done ?? (snapshot.complete || snapshot.error !== undefined || tooLong))
    : source
      ? consumed.done
      : false;
  const isStreaming = source !== null && source !== undefined && !isComplete;

  const error = useMemo<BlockQuiltError | null>(() => {
    if (consumed.failure) return createError(consumed.failure.code, consumed.failure.message);
    if (tooLong) {
      return createError(
        "INPUT_LIMIT",
        `Streamed response is too large (more than ${maxLength} characters).`,
      );
    }
    if (snapshot.error)
      return createError("INVALID_JSON", `Streamed JSON is invalid: ${snapshot.error}`);
    if (isComplete && !snapshot.complete && !consumed.aborted) {
      return createError("INVALID_JSON", "The stream ended before the JSON document was complete.");
    }
    return null;
  }, [consumed, tooLong, maxLength, snapshot, isComplete]);

  return {
    blocks,
    pending: isStreaming ? snapshot.pending : null,
    isComplete,
    isStreaming,
    error,
    text,
  };
}
