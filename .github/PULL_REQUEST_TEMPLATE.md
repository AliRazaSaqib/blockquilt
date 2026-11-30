## What and why

<!-- What does this change, and why? Link the issue: Closes #123 -->

## Checklist

- [ ] `pnpm lint && pnpm typecheck && pnpm test:coverage` pass
- [ ] Added or updated tests (keyboard tests for interactions, a hostile-payload test for anything touching strings, URLs or rendering)
- [ ] New or changed components pass `expectAccessible` (axe)
- [ ] No new runtime dependencies and no `dangerouslySetInnerHTML`
- [ ] Docs updated (README / docs/), and `docs:schema` re-run if schemas changed
- [ ] Added a changeset (`pnpm changeset`) if the published package changed

## Screenshots

<!-- For visual changes: light and dark mode. -->
