// The Android app: the shared logic, a touch view, and what only the phone
// has: the system alert before clearing.
import { Command, Component, UiSchema } from "@effect/ui"
import { Alert, Pressable } from "@effect/ui-native/kit"
import * as Native from "@effect/ui-native/Native"
import { Result } from "effect"
import { FILTERS, filterLabel, summary, TasksLogic, TasksMessage, visible } from "../../shared/Tasks.ts"

const NativeMessage = UiSchema.TaggedEnum({ RequestedClear: {} })

const ink = "#111827"
const muted = "#6b7280"
const accent = "#2563eb"

const button = (h: Native.H<any>, text: string, onPress: any, active = true) =>
  Pressable(h, { onPress, props: { android_ripple: { color: "#00000020" } } })
    .style({ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, backgroundColor: active ? accent : "#e5e7eb" })
    .children(h.text.style({ color: active ? "white" : ink, fontSize: 16 }).children(text))

export const TasksNative = Native.component(TasksLogic, { message: NativeMessage }).make({
  update: {
    // Phone-only: ask with the system alert. The answer is the shared message.
    RequestedClear: ($) =>
      $.run(
        Alert.Alert.make({
          title: "Remove the completed tasks?",
          buttons: [
            { id: "cancel", text: "Cancel", style: "cancel" },
            { id: "remove", text: "Remove", style: "destructive" }
          ]
        }).pipe(Command.map((pressed) =>
          Result.getOrUndefined(pressed) === "remove" ? TasksMessage.ClearedDone() : Component.noop
        ))
      )
  },
  view: (h, model) =>
    h.view.style({ flex: 1, paddingTop: 56, paddingHorizontal: 16, backgroundColor: "white" }).children(
      h.text.style({ fontSize: 28, fontWeight: "bold", color: ink, marginBottom: 12 }).children("Tasks"),
      h.view.style({ flexDirection: "row", gap: 8 }).children(
        h.input.style({ flex: 1, borderWidth: 1, borderColor: "#d1d5db", borderRadius: 8, padding: 10, fontSize: 16 })
          .placeholder("What needs doing?").value(model.draft)
          .on("input", ({ value }) => TasksMessage.ChangedDraft({ value }))
          .on("submit", TasksMessage.AddedTask()),
        button(h, "Add", TasksMessage.AddedTask(), model.draft.trim() !== "")
      ),
      h.view.style({ flexDirection: "row", gap: 8, marginTop: 12 }).children(
        FILTERS.map((filter) =>
          h.view.key(filter).children(
            button(h, filterLabel[filter], TasksMessage.ChoseFilter({ filter }), model.filter === filter)
          )
        )
      ),
      h.scroll.style({ flex: 1, marginTop: 8 }).children(
        visible(model).map((task) =>
          h.view.key(String(task.id)).style({
            flexDirection: "row",
            alignItems: "center",
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderBottomColor: "#f3f4f6"
          }).children(
            // A tap anywhere on the row toggles it.
            h.view.style({ flex: 1, flexDirection: "row", alignItems: "center" })
              .on("press", TasksMessage.ToggledTask({ id: task.id }))
              .children(
                h.text.style({ fontSize: 20, width: 32, color: task.done ? accent : muted }).children(
                  task.done ? "☑" : "☐"
                ),
                h.text.style({
                  fontSize: 17,
                  color: task.done ? muted : ink,
                  textDecorationLine: task.done ? "line-through" : "none"
                }).children(task.title)
              ),
            h.view.style({ padding: 8 }).on("press", TasksMessage.RemovedTask({ id: task.id })).children(
              h.text.style({ fontSize: 18, color: muted }).children("✕")
            )
          )
        )
      ),
      h.view.style({ flexDirection: "row", alignItems: "center", paddingVertical: 16 }).children(
        h.text.style({ flex: 1, color: muted, fontSize: 15 }).children(summary(model)),
        button(h, "Clear done", NativeMessage.RequestedClear(), model.tasks.some((t) => t.done))
      )
    )
})
