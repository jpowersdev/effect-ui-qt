// A tour of the widgets beyond the basics: tabs, group boxes, radios, spin
// boxes, dates, progress, a table, a tree, and pointer and drop events.
import { UiSchema } from "effect/ui"
import { Array as Arr, Schema } from "effect"
import { Qt } from "../../src/index.ts"

export const SIZES = ["Small", "Medium", "Large"] as const

export const FILES = [
  ["README.md", "Markdown", "2 KB"],
  ["flake.nix", "Nix", "3 KB"],
  ["package.json", "JSON", "1 KB"],
  ["src", "Folder", "—"]
] as const

export const TREE: ReadonlyArray<Qt.TreeNode> = [
  {
    id: "src",
    label: "src",
    children: [
      { id: "src/Qt.ts", label: "Qt.ts" },
      { id: "src/QtHost.ts", label: "QtHost.ts" },
      { id: "src/internal", label: "internal", children: [{ id: "src/internal/kinds.ts", label: "kinds.ts" }] }
    ]
  },
  { id: "examples", label: "examples", children: [{ id: "examples/gallery", label: "gallery" }] }
]

export const GalleryModel = Schema.Struct({
  tab: Schema.Finite,
  size: Schema.Finite,
  quantity: Schema.Finite,
  price: Schema.Finite,
  date: Schema.String,
  progress: Schema.Finite,
  file: Schema.Finite,
  node: Schema.String,
  opened: Schema.String,
  clicks: Schema.Finite,
  wheel: Schema.Finite,
  hovering: Schema.Boolean,
  pointer: Schema.String,
  dropped: Schema.Array(Schema.String)
})

export const GalleryMessage = UiSchema.TaggedEnum({
  ChoseTab: { index: Schema.Finite },
  ChoseSize: { index: Schema.Finite },
  SetQuantity: { value: Schema.Finite },
  SetPrice: { value: Schema.Finite },
  SetDate: { value: Schema.String },
  SetProgress: { value: Schema.Finite },
  PickedFile: { row: Schema.Finite },
  PickedNode: { id: Schema.String },
  Opened: { what: Schema.String },
  Clicked: {},
  Wheeled: { delta: Schema.Finite },
  Hovered: { hovering: Schema.Boolean },
  Moved: { x: Schema.Finite, y: Schema.Finite },
  Dropped: { paths: Schema.Array(Schema.String), text: Schema.String }
})
const M = GalleryMessage

const label = (h: Qt.H<any>, text: string) => h.text.style({ width: 80 }).children(text)

// oxlint-disable-next-line effecttsgo/missing-pipeable-signature -- a component, whose call signature effect/ui's Component gives it
export const Gallery = Qt.component({ name: "Gallery", model: GalleryModel, message: GalleryMessage }).make({
  init: () => ({
    tab: 0,
    size: 1,
    quantity: 3,
    price: 9.5,
    date: "2026-12-02",
    progress: 40,
    file: -1,
    node: "",
    opened: "",
    clicks: 0,
    wheel: 0,
    hovering: false,
    pointer: "",
    dropped: []
  }),
  update: {
    ChoseTab: ($, { index }) => $.evolve({ tab: index }),
    ChoseSize: ($, { index }) => $.evolve({ size: index }),
    SetQuantity: ($, { value }) => $.evolve({ quantity: value }),
    SetPrice: ($, { value }) => $.evolve({ price: value }),
    SetDate: ($, { value }) => $.evolve({ date: value }),
    SetProgress: ($, { value }) => $.evolve({ progress: value }),
    PickedFile: ($, { row }) => $.evolve({ file: row }),
    PickedNode: ($, { id }) => $.evolve({ node: id }),
    Opened: ($, { what }) => $.evolve({ opened: what }),
    Clicked: ($) => $.evolve({ clicks: (n) => n + 1 }),
    Wheeled: ($, { delta }) => $.evolve({ wheel: (w) => w + delta }),
    Hovered: ($, { hovering }) => $.evolve({ hovering }),
    Moved: ($, { x, y }) => $.evolve({ pointer: `${x}, ${y}` }),
    Dropped: ($, { paths, text }) => $.evolve({ dropped: paths.length > 0 ? paths : [text] })
  },
  view: (h, model) =>
    h.view.style({ flex: 1, padding: 12 }).children(
      h.tabs.style({ flex: 1 }).selectedIndex(model.tab).on("change", ({ index }) => M.ChoseTab({ index })).children(
        // -- inputs ------------------------------------------------------------
        h.tab.title("Inputs").style({ padding: 12 }).children(
          h.group.title("Size").style({ flexDirection: "row", padding: 8 })
            .children(
              Arr.map(SIZES, (size, i) =>
                h.radio.key(size).style({ marginRight: 16 }).checked(model.size === i)
                  .on("change", () => M.ChoseSize({ index: i })).children(size)
              )
            ),
          h.view.style({ flexDirection: "row", alignItems: "center", marginTop: 12 }).children(
            label(h, "Quantity"),
            h.spinBox.attr("id", "quantity").style({ width: 100 }).range(1, 99).value(model.quantity)
              .on("change", ({ value }) => M.SetQuantity({ value })),
            h.text.style({ width: 60, marginLeft: 20 }).children("Price"),
            h.spinBox.attr("id", "price").decimals(2).prefix("€ ").step(0.5).range(0, 1000).style({ width: 110 }).value(model.price)
              .on("change", ({ value }) => M.SetPrice({ value }))
          ),
          h.view.style({ flexDirection: "row", alignItems: "center", marginTop: 12 }).children(
            label(h, "Delivery"),
            h.dateInput.style({ width: 140 }).value(model.date).on("change", ({ value }) => M.SetDate({ value }))
          ),
          h.view.style({ flexDirection: "row", alignItems: "center", marginTop: 12 }).children(
            label(h, "Progress"),
            h.slider.style({ width: 160, marginRight: 12 }).range(0, 100).value(model.progress)
              .on("change", ({ value }) => M.SetProgress({ value })),
            h.progress.style({ flex: 1 }).range(0, 100).value(model.progress)
          ),
          h.text.attr("id", "summary").style({ marginTop: 16, color: Qt.palette("placeholder-text") }).children(
            `${model.quantity} × ${SIZES[model.size]} at €${model.price.toFixed(2)} = €${
              (model.quantity * model.price).toFixed(2)
            }, delivered ${model.date}`
          )
        ),
        // -- data --------------------------------------------------------------
        h.tab.title("Data").style({ flexDirection: "row", padding: 12 }).children(
          h.view.style({ flex: 1, marginRight: 12 }).children(
            h.table.attr("id", "files").style({ flex: 1 }).columns(["Name", "Kind", "Size"]).rows(FILES)
              .selectedRow(model.file)
              .on("change", ({ row }) => M.PickedFile({ row }))
              .on("activate", ({ row }) => M.Opened({ what: FILES[row]?.[0] ?? "" }))
          ),
          h.view.style({ flex: 1 }).children(
            h.tree.attr("id", "tree").style({ flex: 1 }).nodes(TREE).selectedId(model.node)
              .on("change", ({ id }) => M.PickedNode({ id }))
              .on("activate", ({ id }) => M.Opened({ what: id }))
          ),
          h.text.attr("id", "picked").style({ position: "absolute", bottom: 0, left: 12 }).children(
            `Row ${model.file} · node ${model.node || "–"} · opened ${model.opened || "–"}`
          )
        ),
        // -- pointer -----------------------------------------------------------
        h.tab.title("Pointer").style({ padding: 12 }).children(
          h.view.attr("id", "pad").style({
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            borderWidth: 1,
            borderStyle: "dashed",
            borderColor: Qt.palette(model.hovering ? "highlight" : "mid"),
            borderRadius: 6
          })
            .on("click", M.Clicked())
            .on("wheel", ({ deltaY }) => M.Wheeled({ delta: deltaY }))
            .on("mouseenter", M.Hovered({ hovering: true }))
            .on("mouseleave", M.Hovered({ hovering: false }))
            .on("mousemove", ({ x, y }) => M.Moved({ x, y }))
            .on("drop", ({ paths, text }) => M.Dropped({ paths, text }))
            .children(
              h.text.children("Click, scroll, hover, or drop files here"),
              h.text.attr("id", "pointer").style({ marginTop: 8, color: Qt.palette("placeholder-text") }).children(
                `${model.clicks} clicks · wheel ${model.wheel} · ${model.hovering ? `at ${model.pointer}` : "outside"}`
              ),
              h.text.attr("id", "dropped").wordWrap(true).style({ marginTop: 8 }).children(
                model.dropped.length === 0 ? "Nothing dropped yet" : `Dropped: ${Arr.join(model.dropped, ", ")}`
              )
            )
        )
      )
    )
})
