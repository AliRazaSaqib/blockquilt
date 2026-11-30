import { describe, expect, it } from "vitest";
import {
  colorTokenNames,
  darkTokens,
  lightTokens,
  textContrastPairs,
  uiContrastPairs,
  type ColorTokens,
} from "../src/theme/tokens";

/** WCAG 2.x relative luminance of a #rrggbb color. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe.each([
  ["light", lightTokens],
  ["dark", darkTokens],
] as Array<[string, ColorTokens]>)("%s theme tokens", (_name, tokens) => {
  it("defines every token as a hex color", () => {
    for (const name of colorTokenNames) expect(tokens[name]).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it.each(textContrastPairs)("%s on %s meets WCAG AA (4.5:1)", (fg, bg) => {
    expect(contrast(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(4.5);
  });

  it.each(uiContrastPairs)("%s on %s meets WCAG 1.4.11 (3:1)", (fg, bg) => {
    expect(contrast(tokens[fg], tokens[bg])).toBeGreaterThanOrEqual(3);
  });
});
