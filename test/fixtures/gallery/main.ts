import { Effect } from "effect"
import { QtHost, QtHot } from "../../../src/index.ts"
import { Gallery } from "./Gallery.ts"

QtHost.run(Gallery, {}, { window: { title: "Effect UI on Qt: Gallery", width: 680, height: 420 } }).pipe(
  Effect.provide(QtHot.layer([new URL(".", import.meta.url)])),
  Effect.runFork
)
