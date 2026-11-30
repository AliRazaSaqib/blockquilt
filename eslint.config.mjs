// @ts-check
import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import tseslint from "typescript-eslint";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import jsxA11y from "eslint-plugin-jsx-a11y";
import globals from "globals";

/**
 * Security rules shared by every package. blockquilt's core promise is that
 * model output can never become executable code or raw HTML, so these are
 * hard errors everywhere, including the demo and the starter.
 * @type {import("eslint").Linter.RulesRecord}
 */
const securityRules = {
  "react/no-danger": "error",
  "react/no-danger-with-children": "error",
  "no-eval": "error",
  "no-implied-eval": "error",
  "no-new-func": "error",
  "no-script-url": "error",
  "no-restricted-syntax": [
    "error",
    {
      selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
      message: "dangerouslySetInnerHTML is banned in blockquilt. Render text nodes instead.",
    },
    {
      selector: "Property[key.name='dangerouslySetInnerHTML']",
      message: "dangerouslySetInnerHTML is banned in blockquilt. Render text nodes instead.",
    },
    {
      selector: "AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]",
      message: "Direct HTML injection is banned in blockquilt.",
    },
    {
      selector: "CallExpression[callee.property.name='insertAdjacentHTML']",
      message: "Direct HTML injection is banned in blockquilt.",
    },
  ],
};

export default defineConfig(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.next/**",
      "**/coverage/**",
      "**/next-env.d.ts",
      "**/*.tsbuildinfo",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx,js,jsx,mjs,cjs}"],
    plugins: { react, "react-hooks": reactHooks, "jsx-a11y": jsxA11y },
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    settings: { react: { version: "19.0" } },
    rules: {
      ...react.configs.recommended.rules,
      ...react.configs["jsx-runtime"].rules,
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
      ...jsxA11y.configs.strict.rules,
      "react/prop-types": "off",
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
      ...securityRules,
    },
  },
  {
    // Security tests intentionally contain hostile payloads as *data*
    // (javascript: URLs, objects with a dangerouslySetInnerHTML key). JSX usage
    // of dangerouslySetInnerHTML stays banned even here.
    files: ["**/test/**/*.{ts,tsx}", "apps/demo/lib/attacks.ts"],
    rules: {
      "no-script-url": "off",
      "no-restricted-syntax": [
        "error",
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: "dangerouslySetInnerHTML is banned in blockquilt.",
        },
      ],
    },
  },
);
