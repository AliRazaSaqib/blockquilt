# Changesets

This folder holds [changesets](https://github.com/changesets/changesets): small Markdown files describing changes to the published `blockquilt` package.

Add one with `pnpm changeset` in any PR that changes the library. On `main`, the release workflow collects them into a "Version packages" PR; merging that PR publishes to npm with provenance.
