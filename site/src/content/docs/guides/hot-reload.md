---
title: "Hot reload"
description: "Edit a component while its window is open, and it keeps its state."
sidebar:
  order: 8
---

```ts
// main.ts
import { Effect } from "effect"
import { QtHost, QtHot } from "@jpowersdev/effect-ui-qt"
import { Showcase } from "./Showcase.ts"

QtHost.run(Showcase, {}, { window: { title: "Showcase", width: 760, height: 520 } }).pipe(
  Effect.provide(QtHot.layer([new URL(".", import.meta.url)])),
  Effect.runFork
)
```

Save a change to `Showcase.ts` and the open window takes the new code, keeping each component's state.

- `QtHot.layer(paths)` watches files and folders while the app runs.
- When a module changes, it's re-imported and its components are swapped in.
- Files whose names start with a dot, such as editors' temporary files, are skipped.

## When it needs a restart

| Change                                       | Result                              |
| -------------------------------------------- | ----------------------------------- |
| A component's `view`, `update` or styles     | Swapped, state kept                 |
| A component's Model Schema, so state no longer fits | Declined: restart              |
| A module with no component exports           | Declined: restart                   |
| A Schema, constant or ref used by another module | That module keeps the old one   |

Only the changed module is re-imported. Its new components use its new exports, but modules that import it keep
the first copies of anything that isn't a component.
