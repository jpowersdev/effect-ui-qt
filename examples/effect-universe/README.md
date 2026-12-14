# Effect Universe Browser

A standalone cross-platform native desktop browser for [Effect Universe](https://github.com/jpowersdev/effect-universe) — built with `@jpowersdev/effect-ui-qt` the way an external app uses it, with stock NodeGui from npm and CMake packaging for macOS, Windows, and Linux.

![Effect Universe Browser running on Linux](effect-universe.png)

## Features

- **3-pane native Qt layout:** topics list, filtered/sorted repositories list, and scrollable inspector with a 4-column packages table.
- **Live web catalog + temp cache:** fetches the latest `catalog.json` from GitHub via `effect/http` on startup (and on `Ctrl+R` / **Refresh**), caching it in the OS temp directory for instant subsequent opens.
- **Keyboard & clipboard UX:** `Ctrl+K` / `Cmd+K` to focus search, double-tap `Esc` to clear search, click any package row to copy `pnpm add <pkg>`, and external browser links on Linux, macOS, and Windows.
- **Cross-platform packaging:** CMake + CPack configuration in `packaging/` builds a macOS `.dmg`, Windows `.exe` installer, or Linux `.AppImage`.

## Run

```sh
npm install
npx qode main.ts     # opens the window
npx qode smoke.ts    # offline smoke test, saves screenshots/, exits 0 on success
```

## Packaging

```sh
npm run package      # a .dmg on macOS, .exe on Windows, or .AppImage on Linux, in build/
```

See [Packaging](https://jpowersdev.github.io/effect-ui-qt/guides/packaging/) for details on `packaging/`.
