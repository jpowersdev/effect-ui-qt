This is `@jpowersdev/effect-ui-qt`, a Qt 6 (NodeGui) host for Effect UI (`effect/ui`). Use `pnpm` from the
repository root, inside `nix develop` (see [CONTRIBUTING.md](CONTRIBUTING.md)).

## Layout

- Package source is in `src`, with test helpers in `src/testing` and internals in `src/internal`.
- Tests are in `test`. Examples are in `examples`.
- `patches/@nodegui__nodegui.patch` patches NodeGui; `pnpm build:addon` compiles it.
- Changesets are in `.changeset`.
- Contributor docs are in `CONTRIBUTING.md`. The docs site is in `site` (Astro Starlight): guides are Markdown in
  `site/src/content/docs`, and the API pages are generated from the JSDoc.

## Documentation

Public API JSDoc follows Effect's guidance in `.agents/skills/jsdocs`. Load that skill before writing or reviewing
JSDoc. `pnpm jsdocs --check` enforces it with Effect's checker, copied into `scripts/jsdocs`.

The skill is adapted from Effect's own (`.agents/skills/jsdocs` in Effect-TS/effect, MIT, copyright Effectful
Technologies Inc). Keep it close to Effect's: change only what this package needs.

## Validation

| Change type                    | Validation                                                               |
| ------------------------------ | ------------------------------------------------------------------------ |
| Runtime source or test changes | `pnpm check`, `pnpm lint`, `pnpm test <files>`                           |
| JSDoc text, category, link     | `pnpm jsdocs --check`                                                    |
| JSDoc examples                 | `pnpm jsdocs --check`, `pnpm check`, `pnpm lint`, `pnpm test <src file>` |

`pnpm test` runs vitest under qode with Qt offscreen, including the examples in `src`'s JSDoc. It exits when the run
ends. Pass files to run only those. Report any commands that could not be run.

`pnpm lint` also checks formatting with dprint, using Effect's configuration (`dprint.json`); `pnpm lint-fix` formats.
