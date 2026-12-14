---
title: "Hot reload"
description: "Edit components in a running Qt window without losing application state."
sidebar:
  order: 8
---

In development (`NODE_ENV !== "production"`), `QtHot.layer` watches your source files and swaps edited components into the running window without closing it or losing where you were.

```ts
// main.ts
import { Effect } from "effect"
import { QtHost, QtHot } from "@jpowersdev/effect-ui-qt"
import { Showcase } from "./Showcase.ts"

QtHost.run(Showcase, {}, {
  window: { title: "Showcase", width: 760, height: 520 }
}).pipe(
  Effect.provide(QtHot.layer([new URL(".", import.meta.url)])),
  Effect.runFork
)
```

Keep components you want to edit live in imported modules like `Showcase.ts`. When you save `Showcase.ts`, `QtHot` re-imports that module and passes its exported components to Effect UI's swap hook so the running window picks up the new code in place. Saving the process entry file (`main.ts`) reports `"restart"` without re-running it.

By default, `QtHot.layer` watches directories recursively for `.ts`, `.mts`, `.js`, and `.mjs` files, skips `node_modules` and any file or folder whose name starts with a dot, and logs one status line per reload to `stderr`.

## Reload outcomes

| Change | Outcome | What happens |
| --- | --- | --- |
| Component `view`, `update`, or styles | `"swapped"` | If the component can keep its current state and bound children, the window takes the new code. Try the interaction again to see a changed `update` handler. |
| Error while loading the edited file (syntax, import, or top-level throw) | `"failed"` | The error is logged and the running window stays up. Fix the file and save again. |
| Model or props `Schema` no longer fits state, or bound children would be lost | `"restart"` | Declined so state isn't corrupted. Restart the app. |
| Entry file (`main.ts`) or a module exporting no components | `"restart"` | Restart the app. |
| `NODE_ENV === "production"` (no hot root mounted) | `"inactive"` | Nothing swaps. You can leave the layer in or provide it only in development. |

## Shared constants, Schemas, and refs

Only the edited module is re-imported. Exported components are updated in place everywhere they're used, so editing a child component's file reaches its parent automatically. Non-component exports aren't swapped: if `Showcase.ts` also exports a color constant, saving it still logs `"swapped"` and `Showcase` uses the new color, while other modules that imported that constant keep their original copy until you restart.

Pass `{ extensions, onReload }` as a second argument to `QtHot.layer` to customize watched extensions or handle outcomes in code. See the [`QtHot` API reference](/effect-ui-qt/api/qthot/) for details.
