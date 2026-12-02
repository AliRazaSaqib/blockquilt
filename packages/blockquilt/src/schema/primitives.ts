import { z } from "zod";
import { LIMITS } from "./limits";
import { stripUnsafeChars } from "../security/text";

/**
 * Plain text, capped at `max` characters, with control and bidi-override
 * characters stripped. Always rendered as a React text node, never as HTML.
 */
export const text = (max: number) =>
  z
    .string()
    .max(max, { error: `Must be at most ${max} characters.` })
    .overwrite(stripUnsafeChars);

/** Short single-line label (titles, captions, button labels). */
export const label = (max: number = LIMITS.maxLabelLength) => text(max);

// "constructor" and "prototype" are excluded because they name built-in
// object members (the input guard drops them as keys, too).
const ID_PATTERN = /^(?!(?:constructor|prototype)$)[A-Za-z0-9][A-Za-z0-9_\-.:]*$/;

/**
 * Identifier used for block ids, action ids, field names and column keys.
 * Restricted to a safe character set so it can be used as a React key,
 * form field name or DOM id fragment without escaping.
 */
export const identifier = () =>
  z
    .string()
    .min(1, { error: "Must not be empty." })
    .max(LIMITS.maxIdLength, { error: `Must be at most ${LIMITS.maxIdLength} characters.` })
    .regex(ID_PATTERN, {
      error: "Must start with a letter or digit and contain only letters, digits, _ - . :",
    });

/** A JSON-safe primitive value (used in table cells and action payloads). */
export const primitive = (maxStringLength: number) =>
  z.union([text(maxStringLength), z.number(), z.boolean(), z.null()]);

/** Optional stable id shared by every block (used as the React key). */
export const blockId = () =>
  identifier().describe("Optional stable id. Used as the React key and for host lookups.");
