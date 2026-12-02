import { describe, expect, it } from "vitest";
import { guardInput } from "../src/security/guard";

describe("guardInput", () => {
  it("returns a deep copy of plain JSON", () => {
    const input = { a: [1, "two", true, null, { b: 3 }] };
    const result = guardInput(input);
    expect(result).toEqual({ ok: true, value: input, warnings: [], nodes: 8 });
    if (result.ok) expect(result.value).not.toBe(input);
  });

  it("drops prototype pollution keys without polluting", () => {
    const input = JSON.parse(
      '{"type":"text","__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"nested":{"prototype":1}}',
    );
    const result = guardInput(input);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const value = result.value as Record<string, unknown>;
    expect(Object.keys(value).sort()).toEqual(["nested", "type"]);
    expect(Object.getPrototypeOf(value)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(result.warnings).toHaveLength(3);
  });

  it("drops functions, symbols, undefined, non-finite numbers and class instances", () => {
    const result = guardInput({
      fn: () => 1,
      sym: Symbol("x"),
      undef: undefined,
      nan: Number.NaN,
      inf: Infinity,
      date: new Date(),
      map: new Map(),
      list: [1, () => 2, 3],
      keep: "yes",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toEqual({ list: [1, 3], keep: "yes" });
  });

  it("rejects circular references", () => {
    const a: Record<string, unknown> = {};
    a.self = a;
    expect(guardInput(a)).toMatchObject({ ok: false, error: expect.stringMatching(/circular/) });
  });

  it("rejects extremely deep nesting without overflowing the stack", () => {
    let deep: unknown = "x";
    for (let i = 0; i < 100_000; i += 1) deep = [deep];
    expect(guardInput(deep)).toMatchObject({ ok: false, error: expect.stringMatching(/deeply/) });
  });

  it("rejects payloads with too many values", () => {
    const huge = Array.from({ length: 60_000 }, (_, i) => i);
    expect(guardInput(huge)).toMatchObject({
      ok: false,
      error: expect.stringMatching(/too large/),
    });
  });

  it("respects custom limits", () => {
    expect(guardInput([[[1]]], { maxJsonDepth: 2 }).ok).toBe(false);
    expect(guardInput([1, 2, 3], { maxJsonNodes: 3 }).ok).toBe(false);
  });

  it("allows null-prototype objects", () => {
    const obj = Object.create(null) as Record<string, unknown>;
    obj.a = 1;
    expect(guardInput(obj)).toMatchObject({ ok: true, value: { a: 1 } });
  });

  it("accepts the same object used twice (shared, not circular)", () => {
    const point = { label: "a", value: 1 };
    const result = guardInput({ series: [{ data: [point] }, { data: [point] }] });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toEqual({ series: [{ data: [point] }, { data: [point] }] });
  });

  it("still rejects true cycles", () => {
    const loop: Record<string, unknown> = { type: "card" };
    loop.children = [loop];
    expect(guardInput(loop)).toEqual({
      ok: false,
      error: "Input contains a circular reference at $.children[0].",
    });
  });

  it("counts repeated objects toward the node budget", () => {
    const leaf = Array.from({ length: 10 }, (_, i) => i);
    const result = guardInput(
      Array.from({ length: 10 }, () => leaf),
      { maxJsonNodes: 50 },
    );
    expect(result.ok).toBe(false);
  });

  it("rejects a huge sparse array without walking it", () => {
    const started = performance.now();
    const result = guardInput(new Array(1e9));
    expect(result.ok).toBe(false);
    expect(performance.now() - started).toBeLessThan(100);
  });
});
