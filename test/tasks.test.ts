// The cross-host task list: its shared logic alone, then the Qt app.
import { assert, describe, it } from "@effect/vitest"
import { QLabel, QScrollArea } from "@nodegui/nodegui"
import { Array as Arr, Effect, Layer, Option } from "effect"
import { Locator, Story, TestHost } from "effect/ui/testing"
import { TasksQt } from "../examples/tasks/qt/TasksQt.ts"
import { summary, TasksLogic, TasksMessage, visible } from "../examples/tasks/shared/Tasks.ts"
import { QtPlay, QtTest, TestQtEvents } from "../src/testing/index.ts"

describe("Tasks logic, with no host", () => {
  it.effect("adds, toggles, filters and clears", () =>
    Effect.gen(function*() {
      const story = yield* Story.make(TasksLogic, {})
      story.send(TasksMessage.ChangedDraft({ value: "  Write docs " }))
        .send(TasksMessage.AddedTask())
        .send(TasksMessage.ToggledTask({ id: 2 }))
        .send(TasksMessage.ChoseFilter({ filter: "active" }))
      assert.deepStrictEqual(Arr.map(visible(story.model), (t) => t.title), ["Write docs"])
      assert.strictEqual(story.model.draft, "")
      story.send(TasksMessage.ClearedDone())
      assert.strictEqual(summary(story.model), "1 task left")
    }))
})

describe("Tasks on Qt", () => {
  it.effect("asks before clearing, on TestHost", () =>
    Effect.gen(function*() {
      const host = yield* TestQtEvents.TestQtHost
      const play = yield* QtPlay.make(TasksQt, {})
      host.answerMessageBox(1) // Cancel
      yield* play.trigger("Clear Completed…")
      yield* play.expect(Locator.text("Try the Qt host")).toExist()
      host.answerMessageBox(0) // Remove
      yield* play.trigger("Clear Completed…")
      yield* play.expect(Locator.text("Try the Qt host")).toBeAbsent()
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(Layer.merge(TestHost.layer(), TestQtEvents.layer))))

  it.effect("adds and completes tasks on real widgets", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(TasksQt, {}, { width: 420, height: 460 })
      yield* app.type(
        Option.getOrThrow(Arr.findFirst(app.widgets(), (w) => w.constructor.name === "QLineEdit")),
        "Ship it"
      )
      yield* app.pressEnter(Option.getOrThrow(Arr.findFirst(app.widgets(), (w) => w.constructor.name === "QLineEdit")))
      assert.include(app.texts(), "Ship it")
      yield* app.click("Ship it")
      yield* app.click("Done")
      assert.deepStrictEqual(
        Arr.filter(app.texts(), (t) => t !== "✕" && !["All", "Active", "Done", "Add"].includes(t)).slice(0, 2),
        [
          "Try the Qt host",
          "Ship it"
        ]
      )
      assert.strictEqual((app.find("#summary") as QLabel).text(), "1 task left")
      // Rows stretch across the scroll view: the checkbox takes the room.
      const area = Option.getOrThrow(Arr.findFirst(app.widgets(), (w) => w instanceof QScrollArea)) as QScrollArea
      assert.isAbove(app.find("Ship it").width(), area.viewport().width() - 60)
      assert.strictEqual(app.window.windowTitle(), "Tasks (1 left)")
    }))
})
