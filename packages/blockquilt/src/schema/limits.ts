/**
 * Hard limits applied to every payload. They bound the work the renderer does
 * and the amount of UI a model can produce, so a malicious or runaway model
 * response cannot freeze the page or flood the user.
 *
 * String and array limits are baked into the schemas. Depth and block count
 * can be tightened per render via `maxDepth` / `maxBlocks`.
 */
export const LIMITS = {
  /** Maximum nesting depth of blocks (top-level blocks are depth 1). */
  maxDepth: 5,
  /** Maximum total number of blocks in one document, at any depth. */
  maxBlocks: 200,
  /** Body text (paragraphs, alert messages). */
  maxTextLength: 10_000,
  /** Titles, labels, captions, placeholders. */
  maxLabelLength: 300,
  /** Table cells and list items. */
  maxCellLength: 2_000,
  /** URLs inside inline markdown links. */
  maxUrlLength: 2_048,
  /** Identifiers: block ids, action ids, field names, column keys. */
  maxIdLength: 64,
  /** Children of a single container block. */
  maxChildren: 50,
  /** Items in a list, options in a select, stats items. */
  maxItems: 100,
  /** Table columns. */
  maxColumns: 20,
  /** Table rows. */
  maxRows: 500,
  /** Points in one chart series. */
  maxDataPoints: 200,
  /** Series in one chart. */
  maxSeries: 8,
  /** Fields in one form. */
  maxFields: 30,
  /** Footer actions on a card. */
  maxActions: 6,
  /** Tabs in a tabs block. */
  maxTabs: 10,
  /** Keys in a button payload. */
  maxPayloadKeys: 20,
  /** Source text in a code block. */
  maxCodeLength: 20_000,
  /** Bars in a progress block. */
  maxProgressItems: 20,
  /** Rows in a key-value block. */
  maxKeyValueItems: 50,
  /** Pixel size hint for images (width or height). */
  maxImageDimension: 4_000,
  /** Raw JSON string size accepted by `parseBlocks` / the renderer (bytes, approx.). */
  maxInputLength: 512_000,
  /** Raw JSON nesting depth checked before schema validation. */
  maxJsonDepth: 64,
  /** Total JSON values (objects, arrays, primitives) checked before schema validation. */
  maxJsonNodes: 50_000,
} as const;

export type Limits = typeof LIMITS;
