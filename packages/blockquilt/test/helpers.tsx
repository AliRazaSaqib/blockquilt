import { configureAxe } from "vitest-axe";
import type { AxeMatchers } from "vitest-axe/matchers";
import { expect } from "vitest";

declare module "vitest" {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type, @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars
  interface Assertion<T = any> extends AxeMatchers {}
}

/**
 * axe runner for jsdom. `color-contrast` needs real layout and canvas, which
 * jsdom lacks; contrast is verified separately against the design tokens in
 * theme.test.ts.
 */
export const axe = configureAxe({
  rules: {
    "color-contrast": { enabled: false },
  },
});

/** Asserts that the rendered container has no axe violations. */
export async function expectAccessible(container: Element) {
  const results = await axe(container);
  expect(results).toHaveNoViolations();
}
