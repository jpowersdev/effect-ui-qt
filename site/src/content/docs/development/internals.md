---
title: "Internals"
description: "The Renderer.Host hooks the host implements, and where things are in the source."
---

## Host hooks

The host implements the optional `Renderer.Host` hooks the runtime uses:
- **`unmounting`** holds the window's last frame while a mount closes, instead of painting
  each widget's removal.
- **`hot`** turns on hot reload.
- **`removeChildren`** removes a parent's children in one pass.

The host uses `setEvents`, not the `events` hook. Its events already work the way `events`
expects: signals are wired once per widget, and an event resolves its handlers along the
path from its widget up. Switching is one function (`along` in `QtHost.ts`).

## Layout

- `src/Qt.ts`: the vocabulary, `Qt.Style`, `Qt.palette`, `Qt.Host`
- `src/QtHost.ts`: the `Renderer.Host`, window services, `QtHost.run` and `QtHost.layer`
- `src/QtCommand.ts`, `src/QtSubscription.ts`, `src/QtKeyboard.ts`, `src/QtHot.ts`
- `src/internal/kinds.ts`: what each tag is (widget, children, value, props, signals)
- `src/internal/pointer.ts`, `src/internal/dialogs.ts`: pointer and drop events, dialogs
- `src/internal/style.ts`: the style compiler (Yoga, stylesheet, content margins)
- `src/testing/`: `QtPlay`, `QtTest`, `TestQtEvents`
- `examples/`: `notes`, `gallery`, `showcase`, `counter`, `tasks` (Qt and React Native) and
  `desktop` (the checklist CI runs on three systems)
- `test/`: the test suite
- `flake.nix`: the dev shells and the `qode` package
- `tsconfig.build.json`: the `pnpm build` settings
- `.changeset/`, `.github/workflows/`: releases and CI
