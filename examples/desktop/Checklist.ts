// A packing checklist: a field, a button, checkboxes and a progress bar.
// The footer names the platform, so a screenshot says where it ran.
import { Schema } from "effect"
import { Head, UiSchema } from "effect/ui"
import { Qt } from "@jpowersdev/effect-ui-qt"

const Item = Schema.Struct({ id: Schema.Number, label: Schema.String, done: Schema.Boolean })

export const ChecklistModel = Schema.Struct({
  items: Schema.Array(Item),
  draft: Schema.String,
  nextId: Schema.Number
})

export const ChecklistMessage = UiSchema.TaggedEnum({
  UpdatedDraft: { value: Schema.String },
  Added: {},
  Toggled: { id: Schema.Number },
  ClearedDone: {}
})

const M = ChecklistMessage

export const platform = `${process.platform} ${process.arch}, Node ${process.versions.node}`

export const Checklist = Qt.component({
  name: "Checklist",
  model: ChecklistModel,
  message: ChecklistMessage
}).make({
  init: () => ({
    items: [
      { id: 1, label: "Passport", done: false },
      { id: 2, label: "Charger", done: false }
    ],
    draft: "",
    nextId: 3
  }),
  update: {
    UpdatedDraft: ($, { value }) => $.evolve({ draft: value }),
    Added: ($) => {
      const label = $.model.draft.trim()
      if (label === "") return $.evolve({ draft: "" })
      const id = $.model.nextId
      return $.evolve({ items: (items) => [...items, { id, label, done: false }], draft: "", nextId: id + 1 })
    },
    Toggled: ($, { id }) =>
      $.evolve({ items: (items) => items.map((item) => item.id === id ? { ...item, done: !item.done } : item) }),
    ClearedDone: ($) => $.evolve({ items: (items) => items.filter((item) => !item.done) })
  },
  head: ({ model }) => [Head.title(`Checklist (${model.items.filter((i) => i.done).length}/${model.items.length})`)],
  view: (h, model) => {
    const done = model.items.filter((item) => item.done).length
    return h.view.style({ flexDirection: "column", padding: 20, flex: 1 }).children(
      h.text.style({ fontSize: 20, fontWeight: 700, marginBottom: 12 }).children("Packing list"),
      h.view.style({ flexDirection: "row", marginBottom: 12 }).children(
        h.input.attr("id", "draft").style({ flex: 1, marginRight: 8 })
          .placeholder("Add an item")
          .value(model.draft)
          .on("input", ({ value }) => M.UpdatedDraft({ value }))
          .on("enter", M.Added()),
        h.button.style({ minWidth: 72 }).enabled(model.draft.trim() !== "").on("clicked", M.Added()).children("Add")
      ),
      h.scrollView.style({ flex: 1 }).children(
        h.view.style({ flexDirection: "column" }).children(
          ...model.items.map((item) =>
            h.checkbox.key(String(item.id)).style({ marginBottom: 6 })
              .checked(item.done)
              .on("change", () => M.Toggled({ id: item.id }))
              .children(item.label)
          )
        )
      ),
      h.view.style({ flexDirection: "row", alignItems: "center", marginTop: 12 }).children(
        h.progress.style({ flex: 1, marginRight: 12 }).range(0, Math.max(model.items.length, 1)).value(done),
        h.text.attr("id", "summary").children(`${done} of ${model.items.length} packed`)
      ),
      h.view.style({ flexDirection: "row", alignItems: "center", marginTop: 12 }).children(
        h.text.style({ flex: 1, color: "palette(placeholder-text)" }).children(platform),
        h.button.enabled(done > 0).on("clicked", M.ClearedDone()).children("Clear packed")
      )
    )
  }
})
