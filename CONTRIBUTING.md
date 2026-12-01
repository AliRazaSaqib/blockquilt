# Contributing to blockquilt

Thanks for helping! Issues, docs fixes, new blocks and accessibility reports are all welcome.

## Setup

Requirements: Node.js 22.18+ (24 recommended, see `.nvmrc`) and pnpm 11 (`corepack enable`).

```bash
git clone https://github.com/AliRazaSaqib/blockquilt.git
cd blockquilt
pnpm install
pnpm build:lib      # builds packages/blockquilt (the demo and starter import its dist)
pnpm dev            # builds the library, then starts the demo at http://localhost:3000
```

## Repository layout

```
packages/blockquilt   the library (src, test, scripts)
apps/demo             Next.js demo: chat, gallery, security playground
templates/nextjs-starter  minimal starter app
examples/             provider adapters (Anthropic, OpenAI, Vercel AI SDK)
docs/                 guides; docs/schema-reference.md is generated
```

## Scripts

| Command                                | What it does                                              |
| -------------------------------------- | --------------------------------------------------------- |
| `pnpm test`                            | Library tests (Vitest + Testing Library + axe)            |
| `pnpm test:coverage`                   | Tests with coverage (thresholds: 85% lines, 80% branches) |
| `pnpm lint`                            | ESLint for the whole repo, including security rules       |
| `pnpm format`                          | Prettier                                                  |
| `pnpm typecheck`                       | TypeScript in every workspace                             |
| `pnpm build`                           | Library, then demo and starter                            |
| `pnpm size`                            | Min+gzip bundle size against the budget                   |
| `pnpm check:package`                   | publint + Are The Types Wrong                             |
| `pnpm --filter blockquilt docs:schema` | Regenerate `docs/schema-reference.md` (after a build)     |

CI runs format check, lint, build, typecheck, coverage, size, package checks, the demo/starter builds, and the test suite again on React 18.

## Commit style

Use [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(blocks): add timeline block
fix(streaming): handle escaped unicode split across chunks
docs: clarify Tailwind v3 setup
```

## Changesets

Every PR that changes the published package needs a changeset:

```bash
pnpm changeset
```

Pick `blockquilt`, choose patch, minor or major (pre-1.0: breaking changes are minor), and describe the change for users. The release workflow turns changesets into a version PR. Merging that PR **stages** the new version on npm (staged publishing): it is not public until a maintainer approves it with 2FA on npmjs.com or with `npm stage approve <stage-id>`.

## Adding a new block type

Using a hypothetical `timeline` block as the example:

1. **Schema.** In `packages/blockquilt/src/schema/blocks.ts`, add `TimelineBlockSchema` with `z.object`. Every string uses `text(max)` or `label()`, every array has `.max()`, ids use `identifier()`, and nothing accepts URLs, HTML, styles or class names. Add `.describe()` text; it feeds the JSON Schema the model sees. Then:
   - add the type to the `Block` union, `BUILTIN_BLOCK_TYPES`, the `BlockSchema` union and `shallowBlockSchemas`
   - for containers, build the schema with a factory taking the child schema (see `cardSchema`), and teach `schema/walk.ts` where its children live
2. **Component.** Create `src/components/Timeline.tsx` exporting `BlockTimeline({ block, className, renderBlocks, emitAction })`:
   - semantic HTML first; ARIA only when needed
   - `data-blockquilt-block="timeline"` and `data-blockquilt-id={block.id}` on the root
   - Tailwind classes that use `bq-*` tokens only (no hard-coded colors), and `focusRing` on anything focusable
   - render strings as text; never use `dangerouslySetInnerHTML`
3. **Register.** Add it to `builtinComponents` in `src/renderer/registry.ts` and export it from `src/index.ts`.
4. **Prompt.** Add a line to `src/prompt/system-prompt.ts`.
5. **Tests.**
   - schema tests (valid, invalid, limits) in `test/schema.test.ts`
   - component tests with `expectAccessible(container)` in `test/components.test.tsx`
   - add an example to the `kitchenSink` fixture, so the renderer, streaming and fuzz tests cover it automatically
6. **Docs and demo.** Add a row to the README schema table, a gallery example in `apps/demo/lib/gallery-examples.ts`, run `pnpm --filter blockquilt docs:schema`, and add a changeset.

Before opening the PR: `pnpm lint && pnpm typecheck && pnpm test:coverage && pnpm size`.

## Accessibility and security expectations

- New interactive behavior needs keyboard tests.
- Anything that touches strings, URLs or rendering needs a hostile-payload test in `test/security.test.tsx`.
- Don't add runtime dependencies. If you think one is necessary, open an issue first.

## Reporting security issues

Please don't file public issues for vulnerabilities; see [SECURITY.md](./SECURITY.md).
