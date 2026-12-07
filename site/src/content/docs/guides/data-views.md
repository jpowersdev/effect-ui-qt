---
title: "Lists, tables and trees"
description: "Item views built from props: a long list is Qt's, not one widget per row."
sidebar:
  order: 3
---

```ts
h.table.columns(["Name", "Kind", "Size"]).rows([
  ["README.md", "Markdown", "2 KB"],
  ["flake.nix", "Nix", "3 KB"]
])
  .selectedRow(model.file)
  .on("change", ({ row }) => Msg.PickedFile({ row }))
  .on("activate", ({ row }) => Msg.Opened({ row }))
```

- The data is a prop, so a thousand rows are one widget.
- `change` fires when the selection moves. `activate` fires on a double-click or Enter.
- The selection is controlled, like an input's value.

| Tag     | Widget         | Data                                 | Selection           | Payload     |
| ------- | -------------- | ------------------------------------ | ------------------- | ----------- |
| `list`  | `QListWidget`  | `.items([...])`                      | `.selectedIndex(n)` | `{ index }` |
| `table` | `QTableWidget` | `.columns([...]).rows([[...], ...])` | `.selectedRow(n)`   | `{ row }`   |
| `tree`  | `QTreeWidget`  | `.nodes([...])`                      | `.selectedId(id)`   | `{ id }`    |

Use `-1`, or `""` for a tree, for no selection.

## Lists

```ts
h.list
  .items(model.notes.map((note) => note.title || "Untitled"))
  .selectedIndex(model.selected)
  .on("change", ({ index }) => Msg.SelectedNote({ index }))
```

## Trees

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

- Each node needs a unique `id`. Expanded nodes stay expanded across changes by `id`.
- A node takes `cells` instead of `label` for a tree with several columns.

## Lists of widgets

For rows that are widgets, such as a button per row, map the Model into a `scrollView`:

```ts
h.scrollView.style({ flex: 1 }).children(
  model.items.map((item, i) => h.text.key(`${i}:${item}`).children(`${i + 1}. ${item}`))
)
```

Give each row a `.key()`, so a reorder moves widgets instead of rebuilding them.
