import { Effect } from "effect"
import { QtHost, QtHot } from "../../../src/index.ts"
import { Showcase } from "./Showcase.ts"

QtHost.run(Showcase, {}, {
  window: { title: "Effect UI on Qt: Showcase", width: 760, height: 520 }
}).pipe(
  // Edit Showcase.ts while it runs: the window takes the new code and keeps its state.
  Effect.provide(QtHot.layer([new URL(".", import.meta.url)])),
  Effect.runFork
)
