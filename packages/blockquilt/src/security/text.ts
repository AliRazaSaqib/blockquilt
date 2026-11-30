/**
 * Characters that are stripped from every model-provided string:
 * - C0 control characters except tab, newline and carriage return
 * - DEL
 * - Unicode bidirectional overrides/isolates (U+202A–U+202E, U+2066–U+2069)
 *   and LRM/RLM marks, which can visually reorder text ("Trojan Source"
 *   style spoofing, e.g. making `exe.pdf` look like `fdp.exe`).
 */
// eslint-disable-next-line no-control-regex -- matching control characters is the point.
const UNSAFE_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‎‏‪-‮⁦-⁩]/g;

/** Removes control and bidi-override characters. Returns plain text. */
export function stripUnsafeChars(value: string): string {
  return value.replace(UNSAFE_CHARS, "");
}
