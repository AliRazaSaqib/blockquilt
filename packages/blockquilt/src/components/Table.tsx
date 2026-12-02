import { useId } from "react";
import type { TableBlock } from "../schema/blocks";
import { ownValue } from "../own";
import { cx, focusRing } from "./styles";
import type { BlockComponentProps } from "./types";

const align = { left: "text-left", center: "text-center", right: "text-right" } as const;

/** Formats a cell without locale APIs, so server and client output match. */
function Cell({ value }: { value: string | number | boolean | null | undefined }) {
  if (value === null || value === undefined || value === "") {
    return (
      <>
        <span aria-hidden="true">—</span>
        <span className="sr-only">No value</span>
      </>
    );
  }
  if (typeof value === "boolean") return <>{value ? "Yes" : "No"}</>;
  return <>{String(value)}</>;
}

/**
 * Renders a `table` block as a semantic table with column headers and an
 * optional caption, inside a keyboard-scrollable region.
 */
export function BlockTable({ block, className }: BlockComponentProps<TableBlock>) {
  const captionId = useId();

  return (
    <div
      data-blockquilt-block="table"
      data-blockquilt-id={block.id}
      role="region"
      aria-labelledby={block.caption ? captionId : undefined}
      aria-label={block.caption ? undefined : "Data table"}
      // A scrollable region must be focusable so keyboard users can scroll it
      // (WCAG 2.1.1, axe "scrollable-region-focusable").
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className={cx(
        "overflow-x-auto rounded-bq border border-bq-border bg-bq-surface text-bq-fg",
        focusRing,
        className,
      )}
    >
      <table className="w-full border-collapse text-sm">
        {block.caption && (
          <caption
            id={captionId}
            className="border-b border-bq-border px-4 py-3 text-left font-semibold"
          >
            {block.caption}
          </caption>
        )}
        <thead className="bg-bq-surface-muted">
          <tr>
            {block.columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cx(
                  "whitespace-nowrap px-4 py-2 font-semibold",
                  align[column.align ?? "left"],
                )}
              >
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.length === 0 && (
            <tr>
              <td colSpan={block.columns.length} className="px-4 py-6 text-center text-bq-fg-muted">
                No data
              </td>
            </tr>
          )}
          {block.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-t border-bq-border">
              {block.columns.map((column) => (
                <td key={column.key} className={cx("px-4 py-2", align[column.align ?? "left"])}>
                  <Cell value={ownValue(row, column.key)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
