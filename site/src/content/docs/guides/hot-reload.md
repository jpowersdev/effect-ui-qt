---
title: "Hot reload"
description: "Edit a component while its window is open, and it keeps its state."
---

`QtHot.layer([dir])` watches files while the app runs. When a module changes, it re-imports
the module and hands its old and new component exports to Effect UI's swap hook. The window
then takes the new code and keeps each component's state. `pnpm showcase` runs with it, so try
editing `examples/showcase/Showcase.ts` while the window is open.

The app needs a restart when the swap declines: the state no longer fits (a changed Model
Schema, for example), or the changed module exports no components.

Only the changed module is re-imported. A module that imports it keeps the first exports,
which the swap updates in place for components. Other exports, such as Schemas, constants and
refs, aren't swapped: the new components use the new copies, and importers keep the first
ones. The watcher skips files whose names start with a dot, as editors' temporary files do.
