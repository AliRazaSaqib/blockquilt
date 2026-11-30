# Theming

blockquilt's components use Tailwind utilities that read CSS variables (`bg-bq-surface`, `text-bq-fg`, `rounded-bq`, …). Re-theming means overriding variables; there is nothing to eject.

## Setup

### Tailwind v4 (recommended)

```css
@import "tailwindcss";
@import "blockquilt/theme.css";
```

`theme.css` does three things:

1. `@source "./index.js"` makes Tailwind scan blockquilt's compiled components, so their classes are generated.
2. `@theme inline { --color-bq-*: var(--bq-*) }` registers the `bq-*` colors and the `rounded-bq` radius as utilities you can use in your own components too.
3. It defines the light tokens on `:root`, and dark tokens inside `@variant dark { ... }`. Dark mode follows **your** Tailwind `dark` variant, whether that's `prefers-color-scheme` (the default) or a class:

```css
@custom-variant dark (&:where(.dark, .dark *));
```

### Tailwind v3

See the README's "Tailwind v3" section: add `node_modules/blockquilt/dist/**/*.js` to `content`, map the `bq-*` colors to `var(--bq-*)` in `theme.extend`, and `import "blockquilt/tokens.css"`. In `tokens.css`, dark tokens apply under `.dark` or `[data-theme="dark"]`.

### Without Tailwind

The components need Tailwind-generated CSS. If you don't use Tailwind, use `components={{ ... }}` overrides with your own styling, or compile blockquilt's classes once with the Tailwind CLI and ship the resulting CSS.

## Tokens

| Variable                                      | Used for                           | Light                            | Dark                              |
| --------------------------------------------- | ---------------------------------- | -------------------------------- | --------------------------------- |
| `--bq-surface`                                | Card, table and form backgrounds   | `#ffffff`                        | `#18181b`                         |
| `--bq-surface-muted`                          | Table headers, code, skeletons     | `#f4f4f5`                        | `#27272a`                         |
| `--bq-border`                                 | Decorative borders                 | `#e4e4e7`                        | `#3f3f46`                         |
| `--bq-input`                                  | Form control borders (≥ 3:1)       | `#71717a`                        | `#a1a1aa`                         |
| `--bq-fg` / `--bq-fg-muted`                   | Text / secondary text              | `#18181b` / `#52525b`            | `#fafafa` / `#a1a1aa`             |
| `--bq-primary` / `-hover` / `-fg`             | Primary buttons, links, active tab | `#4f46e5` / `#4338ca` / `#fff`   | `#818cf8` / `#a5b4fc` / `#1e1b4b` |
| `--bq-ring`                                   | Focus outline                      | `#4f46e5`                        | `#a5b4fc`                         |
| `--bq-danger` / `-hover` / `-fg`              | Danger buttons                     | `#dc2626` / `#b91c1c` / `#fff`   | `#f87171` / `#fca5a5` / `#450a0a` |
| `--bq-{info,success,warning,error}` and `-bg` | Alerts, trends, validation errors  | dark text on tinted bg           | light text on deep bg             |
| `--bq-chart-1` … `--bq-chart-5`               | Chart series                       | indigo, cyan, amber, pink, green | lighter variants                  |
| `--bq-radius` / `--bq-radius-sm`              | Corner radius (cards / controls)   | `0.75rem` / `0.375rem`           | same                              |

The source of truth is [`src/theme/tokens.ts`](../packages/blockquilt/src/theme/tokens.ts). A unit test checks every text/background pair for WCAG AA (4.5:1) and every UI pair (inputs, focus ring, chart colors) for 3:1 in both modes. If you change tokens, keep those ratios.

## Examples

```css
/* Brand colors */
:root {
  --bq-primary: #0f766e;
  --bq-primary-hover: #115e59;
  --bq-ring: #0f766e;
}

/* Sharper corners */
:root {
  --bq-radius: 0.25rem;
  --bq-radius-sm: 0.125rem;
}

/* Scope a theme to one area */
.support-widget {
  --bq-surface: #fffbeb;
}
```

## Per-block classes

The host app (never the model) can add classes per block type:

```tsx
<BlockQuilt blocks={json} classNames={{ card: "shadow-lg", table: "text-xs" }} className="gap-6" />
```

## Replacing components

```tsx
import { BlockQuilt, type BlockComponentProps, type CardBlock } from "blockquilt";

function BrandCard({ block, renderBlocks }: BlockComponentProps<CardBlock>) {
  return (
    <section className="rounded-3xl bg-gradient-to-b from-white to-zinc-50 p-6">
      <h3>{block.title}</h3>
      {renderBlocks?.(block.children, "children")}
    </section>
  );
}

<BlockQuilt blocks={json} components={{ card: BrandCard }} />;
```

When you replace a component, you take over its accessibility and safety. Render model strings as text nodes, and route links through `sanitizeUrl`.
