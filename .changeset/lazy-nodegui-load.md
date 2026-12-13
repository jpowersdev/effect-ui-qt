---
"@jpowersdev/effect-ui-qt": patch
---

Load `@nodegui/nodegui` lazily when `QtHost` or `QtTest` runs so importing `@jpowersdev/effect-ui-qt` and `@jpowersdev/effect-ui-qt/testing` works out of the box under plain Node (such as `QtPlay` tests in standard Vitest without `qode`), and report a clear error if `QtHost` or `QtTest` is started under `node` instead of `qode`.
