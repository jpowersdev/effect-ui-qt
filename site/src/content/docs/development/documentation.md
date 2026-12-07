---
title: "Documentation"
description: "How the API docs are written and checked, and how this site is built."
---

## API docs

Public API JSDoc follows the guidance Effect uses for its own API, in
`.agents/skills/jsdocs`. Each export has a one-paragraph description, then **When to use**,
**Details** and **Gotchas** where they apply, titled examples, and `@see`, `@stability`,
`@category` and `@since` tags.

`pnpm jsdocs --check` checks every export against it with Effect's checker, copied into
`scripts/jsdocs`, and writes the API model to `.data/jsdocs.json`. CI runs the check.

Examples marked `ts import.meta.vitest` run as tests in `pnpm test`, through
`@effect/doctest`, under qode with Qt offscreen, so an example can mount real widgets.
Examples that open a window stay plain code.

## This site

The site is [Astro Starlight](https://starlight.astro.build/), in `site/`. Guides are Markdown
in `site/src/content/docs`. The API reference is generated: `site/scripts/api.ts` reads
`.data/jsdocs.json` and writes a page per module, so its content comes from the JSDoc.

```sh
pnpm jsdocs                 # writes .data/jsdocs.json
cd site
pnpm install
pnpm dev                    # generates the API pages, then serves the site
```

`.github/workflows/site.yml` builds the site on every pull request and deploys it to GitHub
Pages from `main`.
