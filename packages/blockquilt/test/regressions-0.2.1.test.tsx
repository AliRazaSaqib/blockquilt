import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BlockChart } from "../src/components/Chart";
import { describeChart, normalizeSeries } from "../src/components/chart-math";
import { tokenizeInline } from "../src/markdown/inline";
import { ChartBlockSchema, type ChartBlock } from "../src/schema";

const pie = (data: Array<{ label: string; value: number }>): ChartBlock => ({
  type: "chart",
  kind: "pie",
  title: "Share",
  data,
});

describe("chart regressions", () => {
  it("colors pie slices like the legend when a value is zero", () => {
    const { container } = render(
      <BlockChart
        block={pie([
          { label: "A", value: 0 },
          { label: "B", value: 5 },
          { label: "C", value: 3 },
        ])}
      />,
    );
    const fills = [...container.querySelectorAll("svg path")].map(
      (path) => (path as SVGPathElement).style.fill,
    );
    expect(fills).toEqual(["var(--bq-chart-2)", "var(--bq-chart-3)"]);
  });

  it("uses the slice's own color for a single non-zero slice", () => {
    const { container } = render(
      <BlockChart
        block={pie([
          { label: "A", value: 0 },
          { label: "B", value: 5 },
        ])}
      />,
    );
    expect((container.querySelector("svg circle") as SVGCircleElement).style.fill).toBe(
      "var(--bq-chart-2)",
    );
  });

  it("describes an all-zero pie honestly and draws an empty outline", () => {
    const block = pie([
      { label: "A", value: 0 },
      { label: "B", value: 0 },
    ]);
    expect(describeChart(block, normalizeSeries(block))).toBe(
      "Pie chart with 2 segments, all zero.",
    );
    const { container } = render(<BlockChart block={block} />);
    expect(container.querySelector("svg path")).toBeNull();
  });

  it("keeps every point when labels repeat", () => {
    const block = pie([
      { label: "Other", value: 1 },
      { label: "Other", value: 2 },
    ]);
    expect(normalizeSeries(block)[0]?.data.map((p) => p.label)).toEqual(["Other", "Other (2)"]);
  });

  it("rejects values too large for axis math", () => {
    const point = (value: number) =>
      ChartBlockSchema.safeParse({
        type: "chart",
        kind: "bar",
        title: "T",
        data: [{ label: "a", value }],
      }).success;
    expect(point(1.7e308)).toBe(false);
    expect(point(-1.7e308)).toBe(false);
    expect(point(Number.MAX_SAFE_INTEGER)).toBe(true);
  });
});

describe("inline markdown regressions", () => {
  it("keeps parentheses inside link URLs", () => {
    expect(tokenizeInline("[Pi](https://en.wikipedia.org/wiki/Pi_(constant)) rocks")).toEqual([
      { kind: "link", value: "Pi", href: "https://en.wikipedia.org/wiki/Pi_(constant)" },
      { kind: "text", value: " rocks" },
    ]);
  });

  it("does not italicize arithmetic", () => {
    expect(tokenizeInline("2 * 3 * 4 = 24")).toEqual([{ kind: "text", value: "2 * 3 * 4 = 24" }]);
    expect(tokenizeInline("an *important* word")[1]).toEqual({
      kind: "italic",
      value: "important",
    });
    expect(tokenizeInline("*a*")).toEqual([{ kind: "italic", value: "a" }]);
  });

  it("stays linear on hostile input", () => {
    const hostile = `[x](${"(".repeat(50_000)}`;
    const started = performance.now();
    tokenizeInline(hostile);
    tokenizeInline("*".repeat(100_000));
    expect(performance.now() - started).toBeLessThan(200);
  });
});
