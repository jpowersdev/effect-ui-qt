import { Effect } from "effect"
import { QtHost, QtHot } from "../../../src/index.ts"
import { Notes } from "./Notes.ts"

QtHost.run(Notes, {}, { window: { title: "Notes", width: 720, height: 480 } }).pipe(
  Effect.provide(QtHot.layer([new URL(".", import.meta.url)])),
  Effect.runFork
)
