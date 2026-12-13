---
"@jpowersdev/effect-ui-qt": patch
---

Harden `QtHot.watch` (per-path watcher acquisition so partial failures don't leak, `FSWatcher` error listeners, serialized per-file reloads, post-close swap guards, skipping `node_modules`/dot-directories, and reporting `"restart"` on entry-module edits without re-executing `main.ts`), bound `QtKeyboard.keyName` (`<= 0x10FFFF`) and `keyCode` (`f1`–`f35` plus `0x...` hex round-tripping), tie `QtCommand` dialog schemas directly to `Qt`'s option interfaces, stamp `scripts/build-addon.mjs` with the patch hash and `QT_INSTALL_DIR`, and check `snprintf` bounds in `examples/desktop/packaging/launcher.c`.
