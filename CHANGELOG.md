# @jpowersdev/effect-ui-qt

## 0.1.1

### Patch Changes

- [#3](https://github.com/jpowersdev/effect-ui-qt/pull/3) [`de14f47`](https://github.com/jpowersdev/effect-ui-qt/commit/de14f47fbd0bf97849bc3a45fbf5c4bac2f233c8) Thanks [@jpowersdev](https://github.com/jpowersdev)! - Hot reload now swaps a module that exports Schemas, constants or refs beside its components, instead of always asking for a restart. The watcher also skips editors' temporary files (names starting with a dot) and files deleted before the reload, which used to log a module-not-found error.
