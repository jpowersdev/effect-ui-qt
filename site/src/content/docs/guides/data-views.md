---
title: "Lists, tables, and trees"
description: "Data-driven Qt item views that render large collections inside a single widget."
sidebar:
  order: 3
---

When you need to show a long list, a multi-column table, or a hierarchy, you don't want to allocate a separate widget per row. `list`, `table`, and `tree` wrap Qt's item views and take your data as props, so hundreds or thousands of rows stay inside one widget.

```ts
h.table.columns(["Name", "Kind", "Size"]).rows([
  ["README.md", "Markdown", "2 KB"],
  ["flake.nix", "Nix", "3 KB"]
])
  .selectedRow(model.file)
  .on("change", ({ row }) => Msg.PickedFile({ row }))
  .on("activate", ({ row }) => Msg.Opened({ row }))
```

When the user picks a row, `change` sends its index, and handling `PickedFile` stores that index in `model.file` so the row stays selected on the next render. Once you bind a selection prop (`.selectedIndex()`, `.selectedRow()`, or `.selectedId()`), selection is controlled just like a [controlled input](/effect-ui-qt/guides/inputs/): update your Model on `change` or the host reverts the selection, or leave the prop off to let Qt track selection itself while still firing events. `activate` is separate — it fires when the user triggers Qt's platform activation gesture (typically a double-click or Enter) to act on an item.

| Tag | Qt widget | Data prop | Selection prop | `change` / `activate` payload |
| --- | --- | --- | --- | --- |
| `list` | `QListWidget` | `.items([...])` | `.selectedIndex(n)` | `{ index }` |
| `table` | `QTableWidget` | `.columns([...]).rows([[...], ...])` | `.selectedRow(n)` | `{ row }` |
| `tree` | `QTreeWidget` | `.nodes([...])` | `.selectedId(id)` | `{ id }` |

When nothing is selected, pass `-1` for a `list` or `table` and `""` for a `tree`. A `table` selects whole rows, one at a time, and its cells aren't editable.

## Lists

`list` takes an array of strings and reports the selected row index:

```ts
h.list
  .items(model.notes.map((note) => note.title || "Untitled"))
  .selectedIndex(model.selected)
  .on("change", ({ index }) => Msg.SelectedNote({ index }))
```

## Trees

`tree` takes a recursive array of `Qt.TreeNode` objects. Every `id` must be unique across the entire tree (not just among siblings), and a duplicate throws when the tree is built — path-style IDs like `"src/Qt.ts"` work well:

```ts
const TREE: ReadonlyArray<Qt.TreeNode> = [
  {
    id: "src",
    label: "src",
    children: [
      { id: "src/Qt.ts", label: "Qt.ts" },
      { id: "src/QtHost.ts", label: "QtHost.ts" }
    ]
  }
]

h.tree.nodes(TREE).selectedId(model.node)
  .on("change", ({ id }) => Msg.PickedNode({ id }))
```

Both expansion and selection are preserved by `id` across updates. By default the tree header is hidden; for a multi-column tree, pass `.columns([...])` on `h.tree` and `cells` instead of `label` on each node.

## Custom widget rows

Item views are text-only. When each row needs interactive controls like buttons or checkboxes, map your Model into a `scrollView` with a keyed container per row:

```ts
h.scrollView.style({ flex: 1 }).children(
  model.items.map((item) =>
    h.view.key(item.id).style({ flexDirection: "row", alignItems: "center" }).children(
      h.text.style({ flex: 1 }).children(item.title),
      h.button.on("clicked", Msg.Removed({ id: item.id })).children("Remove")
    )
  )
)
```

Put a stable `.key()` (like a record ID rather than an array index) on each row container so reordering or inserting rows moves existing widgets instead of recreating them. Because this creates real widgets for every row, it fits tens of rows rather than thousands.
