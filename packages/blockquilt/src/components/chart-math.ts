import type { ChartBlock, ChartPoint, ChartSeries } from "../schema/blocks";

/** Formats numbers compactly and locale-independently (no hydration drift). */
export function formatNumber(value: number): string {
  const abs = Math.abs(value);
  const trim = (n: number) => String(Number(n.toFixed(1)));
  if (abs >= 1e9) return `${trim(value / 1e9)}B`;
  if (abs >= 1e6) return `${trim(value / 1e6)}M`;
  if (abs >= 1e4) return `${trim(value / 1e3)}k`;
  if (Number.isInteger(value)) return String(value);
  return String(Number(value.toFixed(2)));
}

function niceNumber(range: number, round: boolean): number {
  const exponent = Math.floor(Math.log10(range));
  const fraction = range / 10 ** exponent;
  let nice: number;
  if (round) nice = fraction < 1.5 ? 1 : fraction < 3 ? 2 : fraction < 7 ? 5 : 10;
  else nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * 10 ** exponent;
}

/** "Nice" axis ticks covering [min, max] (classic Heckbert algorithm). */
export function niceTicks(min: number, max: number, count = 5): number[] {
  let lo = Math.min(min, max);
  let hi = Math.max(min, max);
  if (lo === hi) {
    if (lo === 0) hi = 1;
    else if (lo > 0) lo = 0;
    else hi = 0;
  }
  const range = niceNumber(hi - lo, false);
  const step = niceNumber(range / (count - 1), true);
  const start = Math.floor(lo / step) * step;
  const end = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let value = start; value <= end + step / 2; value += step) {
    ticks.push(Number(value.toPrecision(12)));
  }
  return ticks;
}

/**
 * Turns `data` or `series` into a uniform list of series. Repeated labels in
 * a series get a numeric suffix ("Other", "Other (2)") so no value is hidden
 * and every label stays unique.
 */
export function normalizeSeries(block: ChartBlock): ChartSeries[] {
  const series = block.series ?? [{ name: block.title, data: block.data ?? [] }];
  return series.map((s) => {
    const counts = new Map<string, number>();
    let renamed = false;
    const data = s.data.map((point) => {
      const n = (counts.get(point.label) ?? 0) + 1;
      counts.set(point.label, n);
      if (n === 1) return point;
      renamed = true;
      return { ...point, label: `${point.label} (${n})` };
    });
    return renamed ? { ...s, data } : s;
  });
}

/** All labels across series, in first-seen order. */
export function collectLabels(series: readonly ChartSeries[]): string[] {
  const labels: string[] = [];
  const seen = new Set<string>();
  for (const s of series) {
    for (const point of s.data) {
      if (!seen.has(point.label)) {
        seen.add(point.label);
        labels.push(point.label);
      }
    }
  }
  return labels;
}

/** Looks up a series value by label; missing values are `undefined`. */
export function valueFor(series: ChartSeries, label: string): number | undefined {
  return series.data.find((point) => point.label === label)?.value;
}

function extremes(points: readonly ChartPoint[]) {
  let max = points[0] as ChartPoint;
  let min = points[0] as ChartPoint;
  for (const point of points) {
    if (point.value > max.value) max = point;
    if (point.value < min.value) min = point;
  }
  return { max, min };
}

/** Generates a plain-language summary for screen readers. */
export function describeChart(block: ChartBlock, series: readonly ChartSeries[]): string {
  const unit = block.unit ? ` ${block.unit}` : "";
  const kind = { bar: "Bar chart", line: "Line chart", pie: "Pie chart" }[block.kind];
  const first = series[0];
  if (!first || first.data.length === 0) return `${kind} with no data.`;

  if (series.length > 1) {
    const labels = collectLabels(series);
    return `${kind} comparing ${series.length} series (${series.map((s) => s.name).join(", ")}) across ${labels.length} categories, from ${labels[0]} to ${labels[labels.length - 1]}.`;
  }

  const { max, min } = extremes(first.data);
  if (block.kind === "pie") {
    const total = first.data.reduce((sum, p) => sum + p.value, 0);
    if (total <= 0) return `${kind} with ${first.data.length} segments, all zero.`;
    const pct = Math.round((max.value / total) * 100);
    return `${kind} with ${first.data.length} segments. Largest: ${max.label} at ${formatNumber(max.value)}${unit} (${pct}%).`;
  }
  return `${kind} with ${first.data.length} values. Highest: ${max.label} at ${formatNumber(max.value)}${unit}. Lowest: ${min.label} at ${formatNumber(min.value)}${unit}.`;
}

export interface PieSlice {
  label: string;
  value: number;
  percent: number;
  startAngle: number;
  endAngle: number;
}

/** Converts values into pie slices (angles in radians, starting at 12 o'clock). */
export function pieSlices(data: readonly ChartPoint[]): PieSlice[] {
  const total = data.reduce((sum, point) => sum + Math.max(0, point.value), 0);
  let angle = -Math.PI / 2;
  return data.map((point) => {
    const share = total > 0 ? Math.max(0, point.value) / total : 0;
    const slice = {
      label: point.label,
      value: point.value,
      percent: share * 100,
      startAngle: angle,
      endAngle: angle + share * Math.PI * 2,
    };
    angle = slice.endAngle;
    return slice;
  });
}

/** SVG path for a pie slice. */
export function arcPath(cx: number, cy: number, r: number, start: number, end: number): string {
  const x1 = cx + r * Math.cos(start);
  const y1 = cy + r * Math.sin(start);
  const x2 = cx + r * Math.cos(end);
  const y2 = cy + r * Math.sin(end);
  const large = end - start > Math.PI ? 1 : 0;
  const f = (n: number) => Number(n.toFixed(2));
  return `M${f(cx)} ${f(cy)} L${f(x1)} ${f(y1)} A${r} ${r} 0 ${large} 1 ${f(x2)} ${f(y2)} Z`;
}

/** Shortens long axis labels; the full text is in the data table. */
export function truncate(label: string, max = 12): string {
  return label.length > max ? `${label.slice(0, max - 1)}…` : label;
}
