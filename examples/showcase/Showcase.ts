import { Component, Head, UiSchema } from "effect/ui"
import { Array as Arr, Option, Schema, String as Str } from "effect"
import { Qt, QtCommand, QtSubscription } from "../../src/index.ts"

// -- a child with its own state, kept while its tab is hidden ----------------
//
// The Showcase binds one Tally per tab with `children`, and its view places only
// the active one: the other keeps its Model while it's out of the view.

const TallyMessage = UiSchema.TaggedEnum({ Clicked: {} })

// oxlint-disable-next-line effecttsgo/missing-pipeable-signature -- a component, whose call signature effect/ui's Component gives it
export const Tally = Qt.component({
  name: "Tally",
  props: Schema.Struct({ label: Schema.String }),
  model: Schema.Finite,
  message: TallyMessage
}).make({
  init: () => 0,
  update: { Clicked: ($) => $.model + 1 },
  view: (h, count) =>
    h.view.style({ flexDirection: "row", alignItems: "center", paddingVertical: 8 }).children(
      h.text.style({ flex: 1 }).children(`${h.props.label}: clicked ${count} times`),
      h.button.on("clicked", TallyMessage.Clicked()).children(`Count ${h.props.label}`)
    )
})

// -- the showcase -----------------------------------------------------------

export const SIZES = ["Small", "Medium", "Large"] as const

export const ShowcaseModel = Schema.Struct({
  draft: Schema.String,
  items: Schema.Array(Schema.String),
  notes: Schema.String,
  subscribed: Schema.Boolean,
  size: Schema.Finite,
  volume: Schema.Finite,
  tab: Schema.Literals(["one", "two"]),
  saved: Schema.Boolean,
  closeRefused: Schema.Boolean,
  lastKey: Schema.String,
  window: Schema.String,
  status: Schema.String
})
export type ShowcaseModel = typeof ShowcaseModel.Type

export const ShowcaseMessage = UiSchema.TaggedEnum({
  UpdatedDraft: { value: Schema.String },
  AddedItem: {},
  UpdatedNotes: { value: Schema.String },
  ToggledSubscribed: { checked: Schema.Boolean },
  ChoseSize: { index: Schema.Finite },
  MovedVolume: { value: Schema.Finite },
  ChoseTab: { tab: Schema.Literals(["one", "two"]) },
  PressedFocusDraft: {},
  PressedScrollToEnd: {},
  PressedMeasure: {},
  Measured: { text: Schema.String },
  PressedCopy: {},
  PressedSave: {},
  PressedQuit: {},
  RequestedClose: {},
  PressedKey: { key: Schema.String },
  Resized: { width: Schema.Finite, height: Schema.Finite },
  Done: {}
})
const M = ShowcaseMessage

export const draftRef = Qt.ref("draft", "input")
export const listRef = Qt.ref("list", "scrollView")

const section = (h: Qt.H<any>, title: string) =>
  h.text.style({ fontWeight: "bold", marginTop: 12, marginBottom: 4 }).children(title)

// oxlint-disable-next-line effecttsgo/missing-pipeable-signature -- a component, whose call signature effect/ui's Component gives it
export const Showcase = Qt.component({
  name: "Showcase",
  model: ShowcaseModel,
  message: ShowcaseMessage,
  children: () => ({
    one: Component.child(Tally, { key: "one", props: { label: "one" } }),
    two: Component.child(Tally, { key: "two", props: { label: "two" } })
  })
}).make({
  init: () => ({
    draft: "",
    items: ["Write the host", "Add widgets", "Add commands"],
    notes: "",
    subscribed: false,
    size: 1,
    volume: 40,
    tab: "one" as const,
    saved: true,
    closeRefused: false,
    lastKey: "",
    window: "",
    status: "Ctrl+L focuses the field, Ctrl+S saves, Ctrl+Q quits."
  }),
  update: {
    UpdatedDraft: ($, { value }) => $.evolve({ draft: value }),
    AddedItem: ($) => {
      const item = Str.trim($.model.draft)
      if (item === "") return $.model
      return $.evolve({ draft: "", items: (items) => [...items, item], saved: false })
    },
    UpdatedNotes: ($, { value }) => $.evolve({ notes: value, saved: false }),
    ToggledSubscribed: ($, { checked }) => $.evolve({ subscribed: checked, saved: false }),
    ChoseSize: ($, { index }) => $.evolve({ size: index, saved: false }),
    MovedVolume: ($, { value }) => $.evolve({ volume: value, saved: false }),
    ChoseTab: ($, { tab }) => $.evolve({ tab }),
    PressedFocusDraft: ($) => $.run(QtCommand.focus(draftRef, () => M.Done())),
    PressedScrollToEnd: ($) => $.run(QtCommand.scrollTo(listRef, 1_000_000, () => M.Done())),
    PressedMeasure: ($) =>
      $.run(QtCommand.measure(listRef, (rect) =>
        M.Measured({
          text: Option.match(rect, {
            onNone: () => "The list isn't mounted",
            onSome: ({ height, width, x, y }) => `The list is ${width}×${height} at (${x}, ${y})`
          })
        }))),
    Measured: ($, { text }) => $.evolve({ status: text }),
    PressedCopy: ($) =>
      $.evolve({ status: `Copied ${$.model.items.length} items` }).run(
        QtCommand.writeClipboardText(Arr.join($.model.items, "\n"))
      ),
    PressedSave: ($) => $.evolve({ saved: true, closeRefused: false, status: "Saved" }),
    PressedQuit: ($) => $.run(QtCommand.quit()),
    RequestedClose: ($) => $.evolve({ closeRefused: true }),
    PressedKey: ($, { key }) => $.evolve({ lastKey: key }),
    Resized: ($, { height, width }) => $.evolve({ window: `${width}×${height}` }),
    Done: ($) => $.model
  },
  subscriptions: ({ model }) => [
    QtSubscription.shortcuts([
      { keys: "Ctrl+L", message: M.PressedFocusDraft() },
      { keys: "Ctrl+S", message: M.PressedSave() },
      { keys: "Ctrl+Q", message: M.PressedQuit() }
    ]),
    // Unsaved work keeps the window open: the message is sent instead.
    QtSubscription.onCloseRequested(() => model.saved ? undefined : M.RequestedClose()),
    QtSubscription.onKeyPress(({ key }) => M.PressedKey({ key })),
    QtSubscription.onResize(({ height, width }) => M.Resized({ width, height }))
  ],
  head: ({ model }) => [Head.title(`${model.saved ? "" : "• "}Effect UI on Qt: Showcase`)],
  view: (h, model) =>
    h.view.style({ flexDirection: "row", flex: 1, padding: 16 }).children(
      // Left column: list and inputs.
      h.view.style({ flexDirection: "column", flex: 1, marginRight: 16 }).children(
        section(h, "Tasks"),
        h.view.style({ flexDirection: "row" }).children(
          h.input.ref(draftRef).style({ flex: 1, marginRight: 8 })
            .placeholder("New task, Enter adds it")
            .value(model.draft)
            .on("input", ({ value }) => M.UpdatedDraft({ value }))
            .on("enter", M.AddedItem()),
          h.button.enabled(Str.isNonEmpty(Str.trim(model.draft))).on("clicked", M.AddedItem()).children("Add")
        ),
        h.scrollView.ref(listRef).style({ flex: 1, marginTop: 8, minHeight: 90, padding: 6 }).children(
          Arr.map(model.items, (item, i) => h.text.key(`${i}:${item}`).style({ paddingVertical: 3 }).children(`${i + 1}. ${item}`))
        ),
        h.view.style({ flexDirection: "row", marginTop: 8 }).children(
          h.button.style({ marginRight: 6 }).on("clicked", M.PressedScrollToEnd()).children("Scroll to end"),
          h.button.style({ marginRight: 6 }).on("clicked", M.PressedMeasure()).children("Measure"),
          h.button.on("clicked", M.PressedCopy()).children("Copy")
        ),
        section(h, "Notes"),
        h.textarea.style({ height: 70 }).placeholder("Anything else?").value(model.notes)
          .on("input", ({ value }) => M.UpdatedNotes({ value }))
      ),
      // Right column: controls, tabs and status.
      h.view.style({ flexDirection: "column", width: 260 }).children(
        section(h, "Settings"),
        h.checkbox.checked(model.subscribed).on("change", ({ checked }) => M.ToggledSubscribed({ checked }))
          .children("Subscribe to updates"),
        h.view.style({ flexDirection: "row", alignItems: "center", marginTop: 6 }).children(
          h.text.style({ width: 60 }).children("Size"),
          h.select.style({ flex: 1 }).options(SIZES).selectedIndex(model.size)
            .on("change", ({ index }) => M.ChoseSize({ index }))
        ),
        h.view.style({ flexDirection: "row", alignItems: "center", marginTop: 6 }).children(
          h.text.style({ width: 60 }).children("Volume"),
          h.slider.style({ flex: 1 }).range(0, 100).value(model.volume)
            .on("change", ({ value }) => M.MovedVolume({ value })),
          h.text.style({ width: 32, marginLeft: 6 }).children(String(model.volume))
        ),
        section(h, "Kept tabs"),
        h.view.style({ flexDirection: "row" }).children(
          h.button.enabled(model.tab !== "one").style({ marginRight: 6 }).on("clicked", M.ChoseTab({ tab: "one" }))
            .children("Tab one"),
          h.button.enabled(model.tab !== "two").on("clicked", M.ChoseTab({ tab: "two" })).children("Tab two")
        ),
        model.tab === "one" ? h.children.one() : h.children.two(),
        h.view.style({ flex: 1 }),
        model.closeRefused && h.text.attr("id", "warning").wordWrap(true)
          .style({ color: Qt.palette("highlight"), marginBottom: 6 })
          .children("Unsaved changes: Ctrl+S saves, Ctrl+Q quits without saving."),
        h.text.attr("id", "status").wordWrap(true).style({ color: Qt.palette("placeholder-text") })
          .children(model.status),
        h.text.attr("id", "info").style({ color: Qt.palette("placeholder-text"), marginTop: 4 })
          .children(`Window ${model.window || "–"} · last key ${model.lastKey || "–"}`)
      )
    )
})
