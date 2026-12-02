import { Effect } from "effect"
import { QtHost } from "../../../src/index.ts"
import { TasksQt } from "./TasksQt.ts"

QtHost.run(TasksQt, {}, { window: { title: "Tasks", width: 420, height: 460 } }).pipe(Effect.runFork)
