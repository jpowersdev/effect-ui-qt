import { Head, UiSchema } from "effect/ui"
import { Schema, String as Str, pipe } from "effect"
import { Qt, QtCommand } from "../../src/index.ts"

export const CounterModel = Schema.Struct({
  count: Schema.Finite,
  name: Schema.String
})

export const CounterMessage = UiSchema.TaggedEnum({
  ClickedDecrement: {},
  ClickedIncrement: {},
  UpdatedName: { value: Schema.String },
  SubmittedName: {},
  ClickedQuit: {}
})

const MAX_NAME = 16

// oxlint-disable-next-line effecttsgo/missing-pipeable-signature -- a component, whose call signature effect/ui's Component gives it
export const Counter = Qt.component({
  name: "Counter",
  model: CounterModel,
  message: CounterMessage
}).make({
  init: () => ({ count: 0, name: "" }),
  update: {
    ClickedDecrement: ($) => $.evolve({ count: (count) => count - 1 }),
    ClickedIncrement: ($) => $.evolve({ count: (count) => count + 1 }),
    // Controlled: the Model keeps at most MAX_NAME characters, uppercased, and
    // the host puts the QLineEdit back to what the Model holds.
    UpdatedName: ($, { value }) => $.evolve({ name: pipe(value, Str.toUpperCase, Str.slice(0, MAX_NAME)) }),
    SubmittedName: ($) => $.evolve({ name: "" }),
    ClickedQuit: ($) => $.run(QtCommand.quit())
  },
  head: ({ model }) => [Head.title(`Effect UI on Qt: ${model.count}`)],
  view: (h, model) =>
    h.view.style({ flexDirection: "column", padding: 24, flex: 1 }).children(
      h.text.style({ fontSize: 15 }).children(
        model.name === "" ? "Hello from Effect UI" : `Hello, ${model.name}`
      ),
      h.text.attr("id", "count").style({ fontSize: 56, fontWeight: 700, marginTop: 12, marginBottom: 12 }).children(
        String(model.count)
      ),
      h.view.style({ flexDirection: "row" }).children(
        h.button.style({ marginRight: 8, minWidth: 64 }).on("clicked", CounterMessage.ClickedDecrement()).children("−"),
        h.button.style({ marginRight: 8, minWidth: 64 }).on("clicked", CounterMessage.ClickedIncrement()).children("+"),
        h.button.enabled(model.count !== 0).style({ minWidth: 64 }).on("clicked", CounterMessage.ClickedQuit())
          .children("Quit")
      ),
      h.text.style({ marginTop: 20 }).children("Name (controlled, uppercased, max ", String(MAX_NAME), "):"),
      h.input.style({ marginTop: 6 })
        .placeholder("Type a name, Enter clears it")
        .value(model.name)
        .focused(true)
        .on("input", ({ value }) => CounterMessage.UpdatedName({ value }))
        .on("enter", CounterMessage.SubmittedName()),
      h.text.style({ marginTop: 6, color: "palette(placeholder-text)" }).children(
        `${model.name.length}/${MAX_NAME} characters`
      )
    )
})
