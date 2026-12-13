# Examples

| Example                            | What it shows                                                                                                                                                                      | Run                                                       |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| [tasks](tasks)                     | One Effect UI Model and `update` shared between a Qt desktop app and a React Native (Expo) app                                                                                     | `pnpm tasks`                                              |
| [effect-universe](effect-universe) | Standalone native desktop browser for Effect Universe installing `@jpowersdev/effect-ui-qt` from npm, with CMake packaging for macOS `.dmg`, Windows `.exe`, and Linux `.AppImage` | `cd examples/effect-universe && npm install && npm start` |

[tasks](tasks) runs from the repository root inside `nix develop` (see [CONTRIBUTING.md](../CONTRIBUTING.md)).
[effect-universe](effect-universe) is standalone and uses stock NodeGui from npm, just like an external app.
