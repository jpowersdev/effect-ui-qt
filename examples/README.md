# Examples

| Example                            | What it shows                                                                                                                               | Run                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| [counter](counter)                 | Minimal counter with buttons, text input, and `QtHost.run`                                                                                  | `pnpm example`                                    |
| [showcase](showcase)               | Everyday controls, tabs, refs, shortcuts, close confirmation, and `QtPlay` tests                                                            | `pnpm showcase`                                   |
| [gallery](gallery)                 | Extended widgets across three tabs: spin boxes, dates, progress, tables, trees, and styling                                                 | `pnpm gallery`                                    |
| [notes](notes)                     | Full desktop app: menu bar, context menu, file and message dialogs, tray icon, and extra windows                                            | `pnpm notes`                                      |
| [tasks](tasks)                     | One Effect UI Model and `update` shared between a Qt desktop app and a React Native (Expo) app                                              | `pnpm tasks`                                      |
| [effect-universe](effect-universe) | 3-pane native dark desktop browser for Effect Universe: live GitHub catalog, instant search, shortcuts, and clipboard copy                  | `pnpm universe`                                   |
| [desktop](desktop)                 | Standalone app installing `@jpowersdev/effect-ui-qt` from npm, with CMake packaging for macOS `.dmg`, Windows `.exe`, and Linux `.AppImage` | `cd examples/desktop && npm install && npm start` |

The first six run from the repository root inside `nix develop` (see [CONTRIBUTING.md](../CONTRIBUTING.md)).
[desktop](desktop) is standalone and uses stock NodeGui from npm, just like an external app.
