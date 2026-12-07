---
title: "Setup"
description: "Working on effect-ui-qt itself: the Nix dev shell on Linux and macOS, or macOS without Nix."
---

The repository's dev setup is a Nix flake, for Linux (`x86_64-linux`) and macOS on Apple
silicon (`aarch64-darwin`).

## With Nix

```sh
nix develop          # or direnv: `use flake`
pnpm install
pnpm build:addon     # compiles NodeGui's addon against nixpkgs' Qt 6
pnpm notes           # a small app: menus, file dialogs, JSON on disk, drag and drop
pnpm gallery         # tabs, groups, radios, spin boxes, dates, tables, trees, pointer events
pnpm showcase        # the basics, shortcuts, close veto, commands, bound children
pnpm example         # the small counter
pnpm tasks           # the Qt half of the tasks example
pnpm test            # vitest under qode: TestHost logic tests and offscreen Qt tests
```

The flake provides Node 24, pnpm, CMake, nixpkgs' Qt 6 (`qtbase` and `qtsvg`, plus `qtwayland`
on Linux) and `qode`, which it packages from NodeGui's release binary. On Linux it patches
qode with `autoPatchelf`. The macOS binary needs only system libraries, so it's used as it is.
NodeGui's install scripts are off (`pnpm-workspace.yaml`), so it downloads neither Qt nor qode.
`QT_PLUGIN_PATH` covers only plugins built against the shell's Qt. On Linux these include
Breeze and `plasma-integration`, so Plasma's style, colours and fonts apply. pnpm scripts run
qode through `$QODE`, because NodeGui's own `qode` wrapper in `node_modules/.bin` expects a
downloaded binary. `nix develop .#android`, for the Expo half of the tasks example, is
Linux-only.

## On macOS without Nix

Without Nix, NodeGui's own scripts download Qt and qode, and the patched add-on is built
against that Qt. You need Node 24, pnpm, CMake (`brew install cmake`) and the Xcode command line
tools (`xcode-select --install`).

```sh
pnpm install
