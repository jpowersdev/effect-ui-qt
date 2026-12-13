import { Effect } from "effect"
import { QtHost } from "../../../src/index.ts"
import { Counter } from "./Counter.ts"

QtHost.run(Counter, {}, {
  window: { title: "Effect UI on Qt", width: 420, height: 360 }
}).pipe(Effect.runFork)
