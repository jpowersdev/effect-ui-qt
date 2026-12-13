# Effect Universe Browser

A cross-platform native desktop browser for [Effect Universe](https://github.com/jpowersdev/effect-universe) — built with `effect-ui-qt`.

## Features

- **3-pane native Qt layout:** topics list, filtered repositories list, and scrollable inspector with a packages table.
- **Instant search & sorting:** filter across repo names, package names, summaries, and details (`Ctrl+K` / `Cmd+K` to focus search).
- **Live web catalog + temp cache:** fetches the latest `catalog.json` from GitHub on startup (and on `Ctrl+R` / **Refresh**), caching it in the OS temp directory for instant subsequent opens.
- **Native desktop integration:** system light/dark palette (`Qt.palette`), native menu bar, OS clipboard (`pnpm add <pkg>`), and external browser links on Linux, macOS, and Windows.

## Run

From the repository root:

```sh
pnpm universe
```
