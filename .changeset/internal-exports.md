---
"@jpowersdev/effect-ui-qt": patch
---

Stop exporting `internal/` modules. The package's `./*` export also matched `@jpowersdev/effect-ui-qt/internal/...`, so its internal modules could be imported as if they were public API. They no longer resolve.
