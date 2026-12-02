import { useId } from "react";
import type { ChartBlock, ChartSeries } from "../schema/blocks";
import {
  arcPath,
  collectLabels,
  describeChart,
  formatNumber,
  niceTicks,
  normalizeSeries,
  pieSlices,
  truncate,
  valueFor,
} from "./chart-math";
import { cx, focusRing, surface } from "./styles";
import type { BlockComponentProps } from "./types";

const WIDTH = 640;
const HEIGHT = 300;
const MARGIN = { top: 16, right: 16, bottom: 36, left: 52 };
const PLOT_W = WIDTH - MARGIN.left - MARGIN.right;
const PLOT_H = HEIGHT - MARGIN.top - MARGIN.bottom;

/** Series colors come from theme tokens, never from model output. */
const color = (index: number) => `var(--bq-chart-${(index % 5) + 1})`;

/**
 * Renders a `chart` block as a dependency-free SVG.
 *
 * Accessibility: the SVG is a single `role="img"` named by the title and
 * described by a text summary (model-provided or generated), and the exact
 * numbers are always available in a native disclosure with a data table.
 */
export function BlockChart({ block, className }: BlockComponentProps<ChartBlock>) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descId = `${baseId}-desc`;
  const series = normalizeSeries(block);
  const labels = collectLabels(series);
  const summary = block.summary ?? describeChart(block, series);
  const showLegend = block.kind === "pie" || series.length > 1;

  return (
    <figure
      data-blockquilt-block="chart"
      data-blockquilt-id={block.id}
      data-blockquilt-kind={block.kind}
      className={cx(surface, "flex flex-col gap-3 p-4", className)}
    >
      <figcaption className="space-y-1">
        <span id={titleId} className="block font-semibold">
          {block.title}
        </span>
        <span id={descId} className="block text-sm text-bq-fg-muted">
          {summary}
        </span>
      </figcaption>

      <svg
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="h-auto w-full overflow-visible"
      >
        {block.kind === "pie" ? (
          <Pie series={series[0] as ChartSeries} />
        ) : (
          <Cartesian kind={block.kind} series={series} labels={labels} />
        )}
      </svg>

      {showLegend && <Legend block={block} series={series} />}

      <details className="text-sm">
        <summary className={cx("w-fit cursor-pointer rounded-bq-sm text-bq-fg-muted", focusRing)}>
          Show data table
        </summary>
        <DataTable block={block} series={series} labels={labels} />
      </details>
    </figure>
  );
}

function Cartesian({
  kind,
  series,
  labels,
}: {
  kind: "bar" | "line";
  series: ChartSeries[];
  labels: string[];
}) {
  const values = series.flatMap((s) => s.data.map((p) => p.value));
  const ticks = niceTicks(Math.min(0, ...values), Math.max(0, ...values));
  const yMin = ticks[0] as number;
  const yMax = ticks[ticks.length - 1] as number;
  const y = (v: number) => MARGIN.top + (PLOT_H * (yMax - v)) / (yMax - yMin || 1);
  const band = PLOT_W / Math.max(1, labels.length);
  const labelEvery = Math.ceil(labels.length / 12);

  return (
    <g>
      {ticks.map((tick) => (
        <g key={tick}>
          <line
            x1={MARGIN.left}
            x2={WIDTH - MARGIN.right}
            y1={y(tick)}
            y2={y(tick)}
            className="stroke-bq-border"
            strokeDasharray={tick === 0 ? undefined : "3 3"}
          />
          <text
            x={MARGIN.left - 8}
            y={y(tick)}
            textAnchor="end"
            dominantBaseline="middle"
            className="fill-bq-fg-muted text-[11px]"
          >
            {formatNumber(tick)}
          </text>
        </g>
      ))}

      {labels.map((label, index) =>
        index % labelEvery === 0 ? (
          <text
            key={label}
            x={MARGIN.left + band * (index + 0.5)}
            y={HEIGHT - MARGIN.bottom + 18}
            textAnchor="middle"
            className="fill-bq-fg-muted text-[11px]"
          >
            {truncate(label)}
          </text>
        ) : null,
      )}

      {kind === "bar" ? (
        <Bars series={series} labels={labels} band={band} y={y} />
      ) : (
        <Lines series={series} labels={labels} band={band} y={y} />
      )}
    </g>
  );
}

interface PlotProps {
  series: ChartSeries[];
  labels: string[];
  band: number;
  y: (value: number) => number;
}

function Bars({ series, labels, band, y }: PlotProps) {
  const groupPadding = band * 0.2;
  const barWidth = Math.max(1, (band - groupPadding) / series.length);
  return (
    <g>
      {series.map((s, seriesIndex) =>
        labels.map((label, index) => {
          const value = valueFor(s, label);
          if (value === undefined) return null;
          const top = y(Math.max(0, value));
          const height = Math.max(1, Math.abs(y(value) - y(0)));
          return (
            <rect
              key={`${seriesIndex}-${label}`}
              x={MARGIN.left + band * index + groupPadding / 2 + barWidth * seriesIndex}
              y={value >= 0 ? top : y(0)}
              width={barWidth}
              height={height}
              rx={2}
              style={{ fill: color(seriesIndex) }}
            />
          );
        }),
      )}
    </g>
  );
}

function Lines({ series, labels, band, y }: PlotProps) {
  return (
    <g>
      {series.map((s, seriesIndex) => {
        const points = labels
          .map((label, index) => {
            const value = valueFor(s, label);
            return value === undefined
              ? null
              : { x: MARGIN.left + band * (index + 0.5), y: y(value), label };
          })
          .filter((p): p is { x: number; y: number; label: string } => p !== null);
        const d = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
        return (
          <g key={s.name + seriesIndex}>
            <path
              d={d.join(" ")}
              fill="none"
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeDasharray={seriesIndex % 2 === 1 ? "6 4" : undefined}
              style={{ stroke: color(seriesIndex) }}
            />
            {points.map((p) => (
              <circle
                key={p.label}
                cx={p.x}
                cy={p.y}
                r={3.5}
                className="stroke-bq-surface"
                strokeWidth={1.5}
                style={{ fill: color(seriesIndex) }}
              />
            ))}
          </g>
        );
      })}
    </g>
  );
}

function Pie({ series }: { series: ChartSeries }) {
  const cx = WIDTH / 2;
  const cy = HEIGHT / 2;
  const r = HEIGHT / 2 - 12;
  // Colors follow each value's position in the data, like the legend, even
  // when zero-value slices are left out of the drawing.
  const slices = pieSlices(series.data)
    .map((slice, index) => ({ ...slice, index }))
    .filter((slice) => slice.percent > 0);

  if (slices.length === 0) {
    return <circle cx={cx} cy={cy} r={r} className="fill-none stroke-bq-border" strokeWidth={2} />;
  }
  if (slices.length === 1) {
    return <circle cx={cx} cy={cy} r={r} style={{ fill: color(slices[0]?.index ?? 0) }} />;
  }
  return (
    <g>
      {slices.map((slice) => (
        <path
          key={slice.index}
          d={arcPath(cx, cy, r, slice.startAngle, slice.endAngle)}
          className="stroke-bq-surface"
          strokeWidth={2}
          style={{ fill: color(slice.index) }}
        />
      ))}
    </g>
  );
}

function Legend({ block, series }: { block: ChartBlock; series: ChartSeries[] }) {
  const items =
    block.kind === "pie"
      ? pieSlices(series[0]?.data ?? []).map((slice) => ({
          label: `${slice.label} (${Math.round(slice.percent)}%)`,
        }))
      : series.map((s) => ({ label: s.name }));

  return (
    <ul aria-hidden="true" className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-bq-fg-muted">
      {items.map((item, index) => (
        <li key={item.label + index} className="flex items-center gap-1.5">
          <span className="inline-block size-3 rounded-sm" style={{ background: color(index) }} />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

function DataTable({
  block,
  series,
  labels,
}: {
  block: ChartBlock;
  series: ChartSeries[];
  labels: string[];
}) {
  const unit = block.unit ? ` (${block.unit})` : "";
  return (
    <table className="mt-2 w-full border-collapse text-left text-sm">
      <caption className="sr-only">Data for {block.title}</caption>
      <thead>
        <tr className="border-b border-bq-border">
          <th scope="col" className="py-1 pr-4 font-semibold">
            Label
          </th>
          {series.map((s, index) => (
            <th key={s.name + index} scope="col" className="py-1 pr-4 text-right font-semibold">
              {series.length > 1 ? s.name : "Value"}
              {unit}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {labels.map((label) => (
          <tr key={label} className="border-b border-bq-border last:border-0">
            <th scope="row" className="py-1 pr-4 font-normal">
              {label}
            </th>
            {series.map((s, index) => {
              const value = valueFor(s, label);
              return (
                <td key={s.name + index} className="py-1 pr-4 text-right tabular-nums">
                  {value === undefined ? "—" : String(value)}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
