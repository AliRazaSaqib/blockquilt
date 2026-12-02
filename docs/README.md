# blockquilt docs

| Guide                                     | What's inside                                                      |
| ----------------------------------------- | ------------------------------------------------------------------ |
| [Schema reference](./schema-reference.md) | Every block, prop, type and limit (generated from the Zod schemas) |
| [Streaming](./streaming.md)               | `useBlockQuiltStream`, partial JSON, skeletons, provider adapters  |
| [Theming](./theming.md)                   | Tokens, dark mode, Tailwind v4 and v3 setup, per-block classes     |
| [Security model](./security.md)           | How each defense works and what the host app is responsible for    |
| [Accessibility](./accessibility.md)       | What every block does for assistive tech, and how it is tested     |

Also see the repository [README](../README.md), the [threat model](../SECURITY.md) and [CONTRIBUTING](../CONTRIBUTING.md).

## API at a glance

```ts
// React entry ("use client")
import {
  BlockQuilt, // the renderer
  useBlockQuiltStream, // streaming hook
  createRegistry,
  defineBlock, // custom blocks
  BlockText,
  BlockCard,
  BlockTable,
  BlockList,
  BlockForm, // standalone components
  BlockChart,
  BlockAlert,
  BlockButton,
  BlockStats,
  BlockTabs,
  BlockTimeline,
  BlockCode,
  BlockImage,
  BlockProgress,
  BlockKeyValue,
  BlockSkeleton,
  isAllowedImageHost, // for custom imageHosts policies
} from "blockquilt";

// Server-safe entry (no React)
import {
  parseBlocks, // strict validation with readable errors
  getJsonSchema,
  blockquiltSystemPrompt, // for LLM prompts and structured outputs
  parseStreamingBlocks,
  parsePartialJson, // streaming helpers
  BlockSchema,
  BlockQuiltDocumentSchema,
  LIMITS, // Zod schemas and limits
  isSafeUrl,
  sanitizeUrl,
  guardInput, // security helpers
  type Block,
  type BlockQuiltDocument,
} from "blockquilt/schema";
```

### `<BlockQuilt />` props

| Prop                | Type                                               | Default                            |
| ------------------- | -------------------------------------------------- | ---------------------------------- |
| `blocks`            | document, block array, single block or JSON string | required                           |
| `onAction`          | `(action: BlockQuiltAction) => void`               |                                    |
| `onSubmit`          | `(formId: string, values: FormValues) => void`     |                                    |
| `onError`           | `(error: BlockQuiltError) => void`                 | `console.warn` in development      |
| `fallback`          | `ReactNode \| (error) => ReactNode`                | dev warning; nothing in production |
| `devWarnings`       | `boolean`                                          | `NODE_ENV !== "production"`        |
| `components`        | `{ [type]: Component }`                            |                                    |
| `registry`          | `BlockRegistry`                                    | built-ins                          |
| `maxDepth`          | `number`                                           | `5`                                |
| `maxBlocks`         | `number`                                           | `200`                              |
| `classNames`        | `{ [type]: string }`                               |                                    |
| `className`         | `string`                                           |                                    |
| `isStreaming`       | `boolean`                                          | `false`                            |
| `pending`           | `{ type?: string } \| null`                        |                                    |
| `completionMessage` | `string \| false`                                  | `"Response ready."`                |

### Error codes

| Code                  | Meaning                                                 |
| --------------------- | ------------------------------------------------------- |
| `INVALID_JSON`        | The input string (or stream) is not valid JSON          |
| `INPUT_LIMIT`         | Input too large, too deep, too many values, or circular |
| `INVALID_INPUT`       | Not a document, block array or block                    |
| `UNSUPPORTED_VERSION` | `version` is not `"1"`                                  |
| `UNKNOWN_BLOCK`       | `type` is not registered                                |
| `INVALID_BLOCK`       | Props failed validation (see `error.issues`)            |
| `MAX_DEPTH`           | Nested deeper than `maxDepth`                           |
| `MAX_BLOCKS`          | More than `maxBlocks` blocks in total                   |
| `RENDER_ERROR`        | A component threw while rendering                       |
