import { act, render, renderHook, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import { describe, expect, it } from "vitest";
import {
  BlockQuilt,
  findJsonStart,
  parsePartialJson,
  parseStreamingBlocks,
  useBlockQuiltStream,
  type BlockQuiltStreamSource,
} from "../src";
import { kitchenSink } from "./fixtures";

const compact = JSON.stringify(kitchenSink);
const pretty = JSON.stringify(kitchenSink, null, 2);

function mulberry32(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Splits text into random chunks (1-40 chars) using a seeded PRNG. */
function randomChunks(text: string, seed: number): string[] {
  const rand = mulberry32(seed);
  const chunks: string[] = [];
  let i = 0;
  while (i < text.length) {
    const size = 1 + Math.floor(rand() * 40);
    chunks.push(text.slice(i, i + size));
    i += size;
  }
  return chunks;
}

describe("parsePartialJson", () => {
  it.each([
    '{"a":1}',
    "[1,2,3]",
    '"str"',
    "[42, -3.5e2, 0.5, 1E+3]",
    "true",
    "null",
    '{"nested":{"arr":[{"x":"y"}],"esc":"q\\"\\n\\u00e9\\/"}}',
    "  [ ]  ",
    "{}",
  ])("matches JSON.parse for complete input %s", (text) => {
    const result = parsePartialJson(text);
    expect(result.error).toBeUndefined();
    expect(result.value).toEqual(JSON.parse(text));
    expect(result.complete).toBe(true);
  });

  it.each([
    ['{"a":"hel', { a: "hel" }],
    ['{"a":1,"b', { a: 1 }],
    ['{"a":1,"b":', { a: 1 }],
    ['{"a":tr', {}],
    ['{"a":-', {}],
    ['{"a":12', { a: 12 }],
    ['[1,2,{"x":nul', [1, 2, {}]],
    ['{"a":"x\\', { a: "x" }],
    ['{"a":"\\u00', { a: "" }],
    ['{"a":[', { a: [] }],
    ["[", []],
  ])("recovers a best-effort value from %s", (text, expected) => {
    const result = parsePartialJson(text);
    expect(result.error).toBeUndefined();
    expect(result.value).toEqual(expected);
    expect(result.complete).toBe(false);
  });

  it("tracks which containers are closed", () => {
    const result = parsePartialJson('{"blocks":[{"a":1},{"b":2');
    const blocks = (result.value as { blocks: object[] }).blocks;
    expect(result.isComplete(blocks[0])).toBe(true);
    expect(result.isComplete(blocks[1])).toBe(false);
    expect(result.isComplete(blocks)).toBe(false);
    expect(result.isComplete("primitive")).toBe(false);
  });

  it("returns undefined for empty or whitespace input", () => {
    expect(parsePartialJson("   ")).toMatchObject({ value: undefined, complete: false });
    expect(parsePartialJson("-")).toMatchObject({ value: undefined, complete: false });
  });

  it("treats a trailing bare number as incomplete", () => {
    expect(parsePartialJson("12")).toMatchObject({ value: 12, complete: false });
  });

  it.each([
    '{"a" 1}',
    "{a:1}",
    "[1 2]",
    '{"a":1 "b"}',
    "@",
    '"\\x"',
    '"\\uZZZZ"',
    "tru e",
    "[1.e5]",
  ])("reports syntax errors for %s", (text) => {
    expect(parsePartialJson(text).error).toBeTruthy();
  });

  it("enforces a nesting limit instead of overflowing the stack", () => {
    const deep = "[".repeat(100_000);
    expect(parsePartialJson(deep).error).toMatch(/Nesting/);
    expect(parsePartialJson("[[[1]]]", { maxDepth: 2 }).error).toMatch(/Nesting/);
  });

  it("does not let __proto__ keys alter prototypes", () => {
    const result = parsePartialJson('{"__proto__":{"polluted":true},"a":1}');
    const value = result.value as Record<string, unknown>;
    expect(Object.getPrototypeOf(value)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("findJsonStart skips prose and code fences", () => {
    expect(findJsonStart("Sure! ```json\n{")).toBe(14);
    expect(findJsonStart("no json")).toBe(-1);
    // Prose brackets are skipped; a bracket at the very end may still be JSON.
    expect(findJsonStart("[1]")).toBe(-1);
    expect(findJsonStart("a [ then {")).toBe(9);
    expect(findJsonStart('Use {curly} braces: {"blocks":[]}')).toBe(20);
    expect(findJsonStart('x [1] y [{"type"', 2)).toBe(8);
  });
});

describe("parseStreamingBlocks", () => {
  it.each([
    ["compact", compact],
    ["pretty", pretty],
  ])(
    "every prefix of the %s fixture yields only final, stable blocks",
    (_name, text) => {
      const finalBlocks = kitchenSink.blocks;
      let lastCount = 0;
      for (let end = 0; end <= text.length; end += 1) {
        const snapshot = parseStreamingBlocks(text.slice(0, end));
        expect(snapshot.error).toBeUndefined();
        // Finished blocks are always an exact prefix of the final result...
        expect(snapshot.blocks).toEqual(finalBlocks.slice(0, snapshot.blocks.length));
        // ...and the count never goes backwards (no flicker).
        expect(snapshot.blocks.length).toBeGreaterThanOrEqual(lastCount);
        lastCount = snapshot.blocks.length;
      }
      expect(parseStreamingBlocks(text)).toMatchObject({ complete: true, pending: null });
      expect(lastCount).toBe(finalBlocks.length);
    },
    30_000,
  );

  it("reports the type of the pending block", () => {
    const snapshot = parseStreamingBlocks(
      '{"version":"1","blocks":[{"type":"text","content":"a"},{"type":"table","col',
    );
    expect(snapshot.blocks).toHaveLength(1);
    expect(snapshot.pending).toEqual({ type: "table" });
    expect(parseStreamingBlocks('{"blocks":[{"con').pending).toEqual({});
  });

  it("handles arrays, single blocks, prose and fences", () => {
    expect(parseStreamingBlocks('[{"type":"text","content":"a"}]').blocks).toHaveLength(1);
    expect(parseStreamingBlocks('{"type":"alert","message":"m"}')).toMatchObject({
      blocks: [{ type: "alert" }],
      complete: true,
    });
    expect(parseStreamingBlocks('{"type":"alert","mess')).toMatchObject({
      blocks: [],
      pending: { type: "alert" },
    });
    expect(
      parseStreamingBlocks('Here you go:\n```json\n[{"type":"text","content":"x"}]\n```').blocks,
    ).toHaveLength(1);
    expect(parseStreamingBlocks("Thinking...")).toEqual({
      blocks: [],
      pending: null,
      complete: false,
    });
    expect(parseStreamingBlocks('{"version":"1"')).toMatchObject({ blocks: [], pending: {} });
  });

  it("treats a trailing primitive in an open array as pending", () => {
    expect(parseStreamingBlocks('["abc')).toMatchObject({ blocks: [], pending: {} });
    expect(parseStreamingBlocks('["abc", {"type"')).toMatchObject({ blocks: ["abc"] });
  });

  it("surfaces syntax errors", () => {
    expect(parseStreamingBlocks('{"blocks": [}').error).toBeTruthy();
  });
});

function streamOf(chunks: Array<string | Uint8Array>, options: { failAt?: number } = {}) {
  let index = 0;
  return new ReadableStream<string | Uint8Array>({
    pull(controller) {
      if (options.failAt === index) {
        controller.error(new Error("network down"));
        return;
      }
      const chunk = chunks[index++];
      if (chunk === undefined) controller.close();
      else controller.enqueue(chunk);
    },
  });
}

describe("useBlockQuiltStream", () => {
  it("is idle without a source", () => {
    const { result } = renderHook(() => useBlockQuiltStream(null));
    expect(result.current).toMatchObject({
      blocks: [],
      isComplete: false,
      isStreaming: false,
      error: null,
    });
  });

  it("follows a growing string and keeps finished blocks stable", () => {
    const { result, rerender } = renderHook(({ text }) => useBlockQuiltStream(text), {
      initialProps: { text: compact.slice(0, 120) },
    });
    expect(result.current.isStreaming).toBe(true);
    const firstBlock = result.current.blocks[0];
    expect(firstBlock).toEqual(kitchenSink.blocks[0]);

    rerender({ text: compact.slice(0, 600) });
    expect(result.current.blocks[0]).toBe(firstBlock);
    expect(result.current.pending).not.toBeNull();

    rerender({ text: compact });
    expect(result.current).toMatchObject({
      isComplete: true,
      isStreaming: false,
      pending: null,
      error: null,
    });
    expect(result.current.blocks).toEqual(kitchenSink.blocks);
  });

  it("honours an explicit done flag for strings", () => {
    const { result } = renderHook(() => useBlockQuiltStream('{"blocks":[', { done: true }));
    expect(result.current.isComplete).toBe(true);
    expect(result.current.error?.message).toMatch(/ended before/);
  });

  it.each([1, 2, 3, 4, 5])("consumes randomly chunked byte streams (seed %i)", async (seed) => {
    const encoder = new TextEncoder();
    // Encode as bytes and split mid multi-byte character on purpose.
    const text = JSON.stringify({
      ...kitchenSink,
      blocks: [...kitchenSink.blocks, { type: "text", content: "héllo ✓ 日本" }],
    });
    const bytes = encoder.encode(text);
    const rand = mulberry32(seed);
    const chunks: Uint8Array[] = [];
    for (let i = 0; i < bytes.length;) {
      const size = 1 + Math.floor(rand() * 64);
      chunks.push(bytes.slice(i, i + size));
      i += size;
    }
    const source = streamOf(chunks);
    const { result } = renderHook(() => useBlockQuiltStream(source));
    await waitFor(() => expect(result.current.isComplete).toBe(true));
    expect(result.current.error).toBeNull();
    expect(result.current.blocks).toEqual(JSON.parse(text).blocks);
  });

  it("reads each stream only once under React StrictMode", async () => {
    const source = streamOf(randomChunks(compact, 3));
    const { result } = renderHook(() => useBlockQuiltStream(source), { wrapper: StrictMode });
    await waitFor(() => expect(result.current.isComplete).toBe(true));
    expect(result.current.error).toBeNull();
    expect(result.current.blocks).toEqual(kitchenSink.blocks);
  });

  it("switches back to idle when the source is cleared", async () => {
    const source = streamOf([compact]);
    const { result, rerender } = renderHook(({ s }) => useBlockQuiltStream(s), {
      initialProps: { s: source as BlockQuiltStreamSource },
    });
    await waitFor(() => expect(result.current.isComplete).toBe(true));
    rerender({ s: null });
    expect(result.current).toMatchObject({ blocks: [], isStreaming: false, isComplete: false });
  });

  it("consumes async iterables of strings", async () => {
    async function* gen() {
      for (const chunk of randomChunks(pretty, 7)) yield chunk;
    }
    const source = gen();
    const { result } = renderHook(() => useBlockQuiltStream(source));
    await waitFor(() => expect(result.current.isComplete).toBe(true));
    expect(result.current.blocks).toEqual(kitchenSink.blocks);
  });

  it("reports transport errors and truncated streams", async () => {
    const failing = streamOf(['{"blocks":['], { failAt: 1 });
    const { result } = renderHook(() => useBlockQuiltStream(failing));
    await waitFor(() => expect(result.current.isComplete).toBe(true));
    expect(result.current.error?.message).toMatch(/network down/);

    const truncated = streamOf(['{"blocks":[{"type":"text","content":"a"}']);
    const second = renderHook(() => useBlockQuiltStream(truncated));
    await waitFor(() => expect(second.result.current.isComplete).toBe(true));
    expect(second.result.current.error?.message).toMatch(/ended before/);
    expect(second.result.current.blocks).toHaveLength(1);
  });

  it("reports invalid JSON while streaming", () => {
    const { result } = renderHook(() => useBlockQuiltStream('{"blocks": [}'));
    expect(result.current.error?.code).toBe("INVALID_JSON");
  });

  it("drives <BlockQuilt /> progressively with skeletons and a single announcement", async () => {
    const chunks = randomChunks(compact, 99);
    function Harness({ source }: { source: BlockQuiltStreamSource }) {
      const stream = useBlockQuiltStream(source);
      return (
        <BlockQuilt
          blocks={stream.blocks}
          pending={stream.pending}
          isStreaming={stream.isStreaming}
        />
      );
    }
    let text = "";
    const { container, rerender } = render(<Harness source={text} />);
    for (const chunk of chunks.slice(0, Math.floor(chunks.length / 2))) {
      text += chunk;
      rerender(<Harness source={text} />);
    }
    expect(container.querySelector("[data-blockquilt-root]")).toHaveAttribute("aria-busy", "true");
    const announcer = () => container.querySelector("[data-blockquilt-root] > [role=status]");
    expect(announcer()).toHaveTextContent("");

    for (const chunk of chunks.slice(Math.floor(chunks.length / 2))) {
      text += chunk;
      await act(async () => rerender(<Harness source={text} />));
    }
    expect(container.querySelector("[data-blockquilt-root]")).not.toHaveAttribute("aria-busy");
    expect(container.querySelector("[data-blockquilt-skeleton]")).toBeNull();
    expect(announcer()).toHaveTextContent("Response ready.");
    expect(container.querySelectorAll("[data-blockquilt-block]").length).toBeGreaterThan(10);
  });
});

describe("streaming robustness", () => {
  const doc =
    '{"version":"1","blocks":[{"type":"text","content":"a"},{"type":"text","content":"b"}]}';

  it("ignores prose brackets before the real JSON", () => {
    const snapshot = parseStreamingBlocks(`Here are results [1]:\n\`\`\`json\n${doc}\n\`\`\``);
    expect(snapshot.blocks).toEqual([
      { type: "text", content: "a" },
      { type: "text", content: "b" },
    ]);
    expect(snapshot.complete).toBe(true);
  });

  it("keeps finished blocks when a later part is malformed", () => {
    const snapshot = parseStreamingBlocks(
      '{"blocks":[{"type":"text","content":"a"},{"type":"text","content":"b"},{"type":"x" oops',
    );
    expect(snapshot.error).toMatch(/Expected/);
    expect(snapshot.blocks).toEqual([
      { type: "text", content: "a" },
      { type: "text", content: "b" },
    ]);
    expect(snapshot.pending).toBeNull();
  });

  it("treats out-of-range numbers like JSON.parse instead of failing", () => {
    const snapshot = parseStreamingBlocks(
      '{"blocks":[{"type":"text","content":"a"},{"type":"stats","items":[{"label":"x","value":1e400}]}]}',
    );
    expect(snapshot.error).toBeUndefined();
    expect(snapshot.blocks).toHaveLength(2);
    expect((snapshot.blocks[1] as { items: Array<{ value: number }> }).items[0]?.value).toBe(
      Infinity,
    );
  });

  it("drops own __proto__ keys from partial JSON", () => {
    const { value } = parsePartialJson('{"a":1,"__proto__":{"polluted":true}}');
    expect(Object.keys(value as object)).toEqual(["a"]);
    const target = Object.assign({}, value);
    expect((target as { polluted?: boolean }).polluted).toBeUndefined();
  });

  it("marks a broken string source as complete", () => {
    const { result } = renderHook(() => useBlockQuiltStream('{"blocks": [}'));
    expect(result.current).toMatchObject({ isComplete: true, isStreaming: false });
    expect(result.current.error?.code).toBe("INVALID_JSON");
  });

  it("caps string sources at maxInputLength and keeps earlier blocks", () => {
    const text = `${doc.slice(0, -2)},{"type":"text","content":"${"x".repeat(200)}"}]}`;
    const { result } = renderHook(() => useBlockQuiltStream(text, { maxInputLength: 120 }));
    expect(result.current.error?.code).toBe("INPUT_LIMIT");
    expect(result.current.isComplete).toBe(true);
    expect(result.current.blocks).toHaveLength(2);
  });

  it("stops and cancels a stream that exceeds maxInputLength", async () => {
    let cancelled = false;
    const source = new ReadableStream<string>({
      pull(controller) {
        controller.enqueue("x".repeat(100));
      },
      cancel() {
        cancelled = true;
      },
    });
    const { result } = renderHook(() => useBlockQuiltStream(source, { maxInputLength: 1000 }));
    await waitFor(() => expect(result.current.isComplete).toBe(true));
    expect(result.current.error?.code).toBe("INPUT_LIMIT");
    expect(cancelled).toBe(true);
  });

  it("cancels the stream when aborted, keeping finished blocks", async () => {
    let cancelled = false;
    let sent = false;
    const source = new ReadableStream<string>({
      pull(controller) {
        if (!sent) controller.enqueue('{"blocks":[{"type":"text","content":"a"},');
        sent = true;
        return new Promise(() => {}); // the model keeps "thinking"
      },
      cancel() {
        cancelled = true;
      },
    });
    const controller = new AbortController();
    const { result } = renderHook(() => useBlockQuiltStream(source, { signal: controller.signal }));
    await waitFor(() => expect(result.current.blocks).toHaveLength(1));
    act(() => controller.abort());
    await waitFor(() => expect(result.current.isComplete).toBe(true));
    expect(result.current.isStreaming).toBe(false);
    expect(result.current.error).toBeNull();
    expect(cancelled).toBe(true);
  });

  it("cancels the stream when the component unmounts", async () => {
    let cancelled = false;
    const source = new ReadableStream<string>({
      pull: () => new Promise(() => {}),
      cancel() {
        cancelled = true;
      },
    });
    const { unmount } = renderHook(() => useBlockQuiltStream(source));
    unmount();
    await waitFor(() => expect(cancelled).toBe(true));
  });

  it("never shows the previous stream's text after the source changes", async () => {
    const first = streamOf([doc]);
    const { result, rerender } = renderHook(({ s }) => useBlockQuiltStream(s), {
      initialProps: { s: first as BlockQuiltStreamSource },
    });
    await waitFor(() => expect(result.current.blocks).toHaveLength(2));
    const second = new ReadableStream<string>({ pull: () => new Promise(() => {}) });
    rerender({ s: second });
    expect(result.current.text).toBe("");
    expect(result.current.blocks).toEqual([]);
  });
});
