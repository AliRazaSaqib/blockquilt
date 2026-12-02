import { describe, expect, it } from "vitest";
import { parseBlocks, prepareInput } from "../src/parse";
import { kitchenSink, nestedCards } from "./fixtures";

describe("parseBlocks", () => {
  it("parses a valid document object", () => {
    const result = parseBlocks(kitchenSink);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.blocks).toHaveLength(kitchenSink.blocks.length);
  });

  it("parses a JSON string", () => {
    const result = parseBlocks(JSON.stringify(kitchenSink));
    expect(result.success).toBe(true);
  });

  it("accepts a bare array and a single block", () => {
    expect(parseBlocks([{ type: "text", content: "a" }])).toMatchObject({
      success: true,
      data: { version: "1", blocks: [{ type: "text", content: "a" }] },
    });
    expect(parseBlocks({ type: "alert", message: "hi" })).toMatchObject({ success: true });
  });

  it("accepts a document without a version", () => {
    expect(parseBlocks({ blocks: [] })).toMatchObject({ success: true, data: { version: "1" } });
  });

  it("reports invalid JSON", () => {
    const result = parseBlocks('{"blocks": [');
    expect(result).toMatchObject({ success: false, error: { code: "INVALID_JSON" } });
  });

  it("reports unsupported versions", () => {
    const result = parseBlocks({ version: "2", blocks: [] });
    expect(result).toMatchObject({ success: false, error: { code: "UNSUPPORTED_VERSION" } });
  });

  it("reports unrecognised shapes", () => {
    for (const input of [42, null, '"text"', { foo: 1 }]) {
      expect(parseBlocks(input)).toMatchObject({
        success: false,
        error: { code: "INVALID_INPUT" },
      });
    }
  });

  it("reports oversized string input before parsing", () => {
    const result = parseBlocks("x".repeat(100), { maxInputLength: 10 });
    expect(result).toMatchObject({ success: false, error: { code: "INPUT_LIMIT" } });
  });

  it("gives readable, path-qualified errors", () => {
    const result = parseBlocks({
      blocks: [
        { type: "text", content: "ok" },
        { type: "card", children: [{ type: "text", content: 5 }] },
      ],
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0]?.path).toBe("blocks[1].children[0].content");
    expect(result.error.message).toMatch(/blocks\[1\]\.children\[0\]\.content/);
  });

  it("truncates long issue lists in the summary", () => {
    const blocks = Array.from({ length: 8 }, () => ({ type: "text" }));
    const result = parseBlocks(blocks);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.message).toMatch(/and 3 more/);
  });

  it("applies custom depth limits", () => {
    expect(parseBlocks([nestedCards(3)], { maxDepth: 2 }).success).toBe(false);
    expect(parseBlocks([nestedCards(3)], { maxDepth: 3 }).success).toBe(true);
  });

  it("returns guard warnings", () => {
    const result = parseBlocks(JSON.parse('[{"type":"text","content":"a","__proto__":{"x":1}}]'));
    expect(result.success).toBe(true);
    expect(result.warnings[0]).toMatch(/dangerous key/);
  });
});

describe("prepareInput", () => {
  it("does not validate individual blocks", () => {
    expect(prepareInput([{ type: "nope" }])).toMatchObject({
      ok: true,
      blocks: [{ type: "nope" }],
    });
  });
});

describe("prepareInput identity and sharing", () => {
  it("accepts the same block object twice", () => {
    const block = { type: "text", content: "hi" };
    const result = parseBlocks({ version: "1", blocks: [block, block] });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.blocks).toHaveLength(2);
  });

  it("returns the same sanitized copy for an unchanged block object", () => {
    const block = { type: "text", content: "hi", onClick: () => {} };
    const a = prepareInput([block]);
    const b = prepareInput({ version: "1", blocks: [block, { type: "text", content: "new" }] });
    expect(a.ok && b.ok).toBe(true);
    if (a.ok && b.ok) {
      expect(b.blocks[0]).toBe(a.blocks[0]);
      expect(b.blocks[0]).not.toBe(block);
      expect(b.blocks[0]).toEqual({ type: "text", content: "hi" });
    }
  });

  it("reports guard problems with the block's path", () => {
    const loop: Record<string, unknown> = { type: "card" };
    loop.children = [loop];
    const result = prepareInput({ blocks: [{ type: "text", content: "ok" }, loop] });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toContain("$.blocks[1].children[0]");
    const warned = prepareInput([{ type: "text", content: "x", fn: () => {} }]);
    expect(warned.warnings).toEqual(["$[0].fn: unsupported function removed"]);
  });

  it("drops non-JSON top-level entries and checks the version", () => {
    const result = prepareInput({ blocks: [undefined, { type: "text", content: "x" }] });
    expect(result).toMatchObject({ ok: true, blocks: [{ type: "text", content: "x" }] });
    expect(prepareInput({ version: 2, blocks: [] })).toMatchObject({
      ok: false,
      error: { code: "UNSUPPORTED_VERSION" },
    });
  });

  it("enforces the total node budget across blocks", () => {
    const big = { type: "list", items: Array.from({ length: 100 }, () => "x") };
    const blocks = Array.from({ length: 600 }, () => big);
    expect(prepareInput(blocks)).toMatchObject({ ok: false, error: { code: "INPUT_LIMIT" } });
  });
});
