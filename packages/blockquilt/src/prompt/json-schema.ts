import { z } from "zod";
import { BlockQuiltDocumentSchema } from "../schema/document";

export interface JsonSchemaOptions {
  /** JSON Schema dialect. Defaults to draft 2020-12. */
  target?: "draft-2020-12" | "draft-7";
}

const cache = new Map<string, Record<string, unknown>>();

/**
 * Returns the JSON Schema for a blockquilt document, generated from the Zod
 * schemas with Zod's built-in converter (no extra dependency).
 *
 * Use it for LLM structured outputs or tool definitions:
 *
 * ```ts
 * // Anthropic tool use
 * tools: [{ name: "render_ui", input_schema: getJsonSchema() }]
 * // OpenAI structured outputs
 * response_format: { type: "json_schema", json_schema: { name: "ui", schema: getJsonSchema() } }
 * ```
 *
 * Runtime-only rules (URL protocol allow-list, depth and total block count,
 * duplicate field names) cannot be expressed in JSON Schema; they are still
 * enforced when the output is rendered or passed to `parseBlocks`.
 */
export function getJsonSchema(options: JsonSchemaOptions = {}): Record<string, unknown> {
  const target = options.target ?? "draft-2020-12";
  let schema = cache.get(target);
  if (!schema) {
    schema = z.toJSONSchema(BlockQuiltDocumentSchema, {
      target,
      io: "input",
      unrepresentable: "any",
    }) as Record<string, unknown>;
    cache.set(target, schema);
  }
  // Return a copy so callers can't mutate the cached schema.
  return structuredClone(schema);
}
