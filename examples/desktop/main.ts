import { Effect } from "effect"
import { QtHost } from "@jpowersdev/effect-ui-qt"
import { Checklist } from "./Checklist.ts"

QtHost.run(Checklist, {}, { window: { title: "Checklist", width: 420, height: 380 } }).pipe(Effect.runFork)
