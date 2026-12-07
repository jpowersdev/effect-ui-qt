---
title: "Building, CI and releasing"
description: "Building the package, what CI checks, and how releases go out."
---

## Building

`pnpm build` compiles `src/` to `dist/`: JavaScript with declarations and source maps. The
package exports `dist/`, because Node won't strip types from `.ts` files under
`node_modules`. The repository's own examples and tests import `src/` directly and don't need
a build. `pnpm pack` makes the tarball, which holds `dist/`, `src/` (for the source maps),
the README and the license.

## CI

Two workflows run on every push and pull request:

- `ci.yml` works in the flake's dev shell. It builds NodeGui's add-on with the patch (cached
  between runs), then runs `pnpm check`, `pnpm build` and `pnpm test`, with Qt offscreen.
- `desktop.yml` packs the package and installs it into `examples/desktop` on Linux, macOS and
  Windows, with stock NodeGui from npm. It typechecks the app, runs its smoke test on real
  widgets, and keeps the screenshots as run artifacts.

## Releasing

A change to the package comes with a changeset: run `pnpm changeset`, pick the bump, and
describe the change for the changelog. On `main`, `.github/workflows/release.yml` gathers
pending changesets into a "Version Packages" pull request. Merging it publishes the new
version to npm from CI, through npm's trusted publishing (no npm token), then tags it and
creates the GitHub release.
