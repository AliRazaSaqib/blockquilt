/**
 * blockquilt: the safe and accessible generative UI kit.
 *
 * This entry includes everything (React components, renderer, streaming).
 * For server-only code (route handlers, edge functions), import from
 * "blockquilt/schema" instead; it has no React dependency.
 */

// Schemas, parsing, security and prompt helpers (also in "blockquilt/schema").
export * from "./schema-entry";

// Renderer
export {
  BlockQuilt,
  type BlockQuiltProps,
  type BlockComponents,
  type PendingBlock,
} from "./renderer/BlockQuilt";
export {
  createRegistry,
  defineBlock,
  getDefaultRegistry,
  builtinComponents,
  type BlockDefinition,
  type BlockRegistry,
  type CreateRegistryOptions,
} from "./renderer/registry";
export { DefaultFallback } from "./renderer/Fallback";

// Components (usable standalone, or as building blocks for overrides)
export { BlockText } from "./components/Text";
export { BlockCard } from "./components/Card";
export { BlockTable } from "./components/Table";
export { BlockList } from "./components/List";
export { BlockForm } from "./components/Form";
export { BlockChart } from "./components/Chart";
export { BlockAlert } from "./components/Alert";
export { BlockButton, buttonClasses, type ButtonVariant } from "./components/Button";
export { BlockStats } from "./components/Stats";
export { BlockTabs } from "./components/Tabs";
export { BlockTimeline } from "./components/Timeline";
export { BlockCode } from "./components/Code";
export { BlockImage } from "./components/Image";
export { BlockProgress } from "./components/Progress";
export { BlockKeyValue } from "./components/KeyValue";
export { isAllowedImageHost, type ImagePolicy } from "./renderer/image-policy";
export { BlockSkeleton } from "./components/Skeleton";
export type { BlockComponentProps, BlockQuiltAction } from "./components/types";
export {
  validateForm,
  validateField,
  buildFieldValidator,
  defaultMessages,
  type FormValues,
  type RawFormValues,
  type FormValidationResult,
} from "./components/form-validation";
export { renderInline, tokenizeInline, type InlineToken } from "./markdown/inline";
export { cx, focusRing } from "./components/styles";

// Streaming
export {
  useBlockQuiltStream,
  type BlockQuiltStreamSource,
  type BlockQuiltStreamState,
  type UseBlockQuiltStreamOptions,
} from "./streaming/useBlockQuiltStream";

// Theme tokens (the same values ship as CSS in blockquilt/theme.css)
export { lightTokens, darkTokens, shapeTokens, colorTokenNames } from "./theme/tokens";
