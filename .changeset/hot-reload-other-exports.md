---
"@jpowersdev/effect-ui-qt": patch
---

Hot reload now swaps a module that exports Schemas, constants or refs beside its components, instead of always asking for a restart. The watcher also skips editors' temporary files (names starting with a dot) and files deleted before the reload, which used to log a module-not-found error.
