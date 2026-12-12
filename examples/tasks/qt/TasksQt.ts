// The Qt app: the shared logic, a desktop view, and what only a desktop has:
// a menu bar with shortcuts, and a confirmation before clearing.
import { Component, UiSchema } from "effect/ui"
import { Array as Arr, Option, String as Str } from "effect"
import { Qt, QtCommand } from "../../../src/index.ts"
import { FILTERS, filterLabel, summary, TasksLogic, TasksMessage, visible } from "../shared/Tasks.ts"

const QtMessage = UiSchema.TaggedEnum({ RequestedClear: {}, PressedQuit: {} })

// oxlint-disable-next-line effecttsgo/missing-pipeable-signature -- a component, whose call signature effect/ui's Component gives it
export const TasksQt = Qt.component(TasksLogic, { message: QtMessage }).make({
  update: {
    // Desktop-only: ask before clearing. The answer is the shared message.
    RequestedClear: ($) =>
      $.run(
        QtCommand.messageBox(
          { text: "Remove the completed tasks?", icon: "question", buttons: ["Remove", "Cancel"] },
          (choice) => Option.contains(choice, "Remove") ? TasksMessage.ClearedDone() : Component.noop
        )
      ),
    PressedQuit: ($) => $.run(QtCommand.quit())
  },
  view: (h, model) =>
    h.view.style({ flexDirection: "column", flex: 1, padding: 16 }).children(
      h.menuBar.children(
        h.menu.title("&Tasks").children(
          h.action.shortcut("Ctrl+Shift+Backspace").on("triggered", QtMessage.RequestedClear()).children(
            "Clear Completed…"
          ),
          h.separator,
          h.action.shortcut("Ctrl+Q").on("triggered", QtMessage.PressedQuit()).children("Quit")
        )
      ),
      h.view.style({ flexDirection: "row" }).children(
        h.input.style({ flex: 1, marginRight: 8 }).placeholder("What needs doing?").value(model.draft)
          .on("input", ({ value }) => TasksMessage.ChangedDraft({ value }))
          .on("enter", TasksMessage.AddedTask()),
        h.button.enabled(Str.isNonEmpty(Str.trim(model.draft))).on("clicked", TasksMessage.AddedTask()).children("Add")
      ),
      h.view.style({ flexDirection: "row", marginTop: 12 }).children(
        Arr.map(FILTERS, (filter) =>
          h.radio.key(filter).style({ marginRight: 16 }).checked(model.filter === filter)
            .on("change", () => TasksMessage.ChoseFilter({ filter })).children(filterLabel[filter])
        )
      ),
      h.scrollView.style({ flex: 1, marginTop: 8, padding: 4 }).children(
        Arr.map(visible(model), (task) =>
          h.view.key(String(task.id)).style({ flexDirection: "row", alignItems: "center", paddingVertical: 2 }).children(
            h.checkbox.style({ flex: 1 }).checked(task.done)
              .on("change", () => TasksMessage.ToggledTask({ id: task.id })).children(task.title),
            h.button.style({ width: 32 }).tooltip("Remove").on("clicked", TasksMessage.RemovedTask({ id: task.id })).children("✕")
          )
        )
      ),
      h.text.attr("id", "summary").style({ marginTop: 8, color: Qt.palette("placeholder-text") }).children(
        summary(model)
      )
    )
})
