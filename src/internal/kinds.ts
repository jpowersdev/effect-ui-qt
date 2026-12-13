/**
 * What each Qt tag is: how its widget is made, where its children go, its
 * controlled value, its props and the signals it turns into events. The host
 * (`QtHost.ts`) is generic over these.
 */
import type {
  QAction,
  QCheckBox,
  QComboBox,
  QDate,
  QDateEdit,
  QDoubleSpinBox,
  QGroupBox,
  QIcon,
  QLabel,
  QLineEdit,
  QListWidget,
  QMainWindow,
  QMenu,
  QPlainTextEdit,
  QProgressBar,
  QPushButton,
  QRadioButton,
  QSlider,
  QSpinBox,
  QSystemTrayIcon,
  QTableWidget,
  QTableWidgetItem,
  QTabWidget,
  QTreeWidget,
  QTreeWidgetItem,
  QWidget,
  TextInteractionFlag
} from "@nodegui/nodegui"
import * as Arr from "effect/Array"
import * as Formatter from "effect/Formatter"
import type * as Qt from "../Qt.ts"
import { hasItemOwnership, hasTextCursor, nodegui } from "./nodegui.ts"
import { text } from "./text.ts"

/** What a kind can ask of the host. */
export interface Ctx {
  /** Dispatches an event from `node`; see the host's `fire`. */
  readonly fire: (node: any, name: string, payload: unknown, bubbles?: boolean, prevent?: () => void) => boolean
  /** A user edit of a controlled value: put it back if the Model doesn't take it. */
  readonly edited: (node: any) => void
  /** Runs `f` with the widget's own change signals ignored. */
  readonly suppress: <A>(f: () => A) => A
  readonly suppressing: () => boolean
  /** Writes the controlled value the Model last asked for again. */
  readonly revert: (node: any) => void
  /** Records where a container's children go, when not the widget itself. */
  readonly setContent: (node: any, content: QWidget) => void
}

export interface Kind {
  readonly create: (props: Readonly<Record<string, unknown>>, ctx: Ctx) => any
  /**
   * Where children go: `flex` into its flex layout, `tabs` as pages, `menu`
   * as menu entries, `tray` as the tray icon's menu. Without it, a kind takes
   * no element children.
   */
  readonly holds?: "flex" | "tabs" | "menu" | "tray" | undefined
  /**
   * Not laid out in its parent: a menu bar goes to its window, a context menu
   * to its parent's right-click, a tray icon and a window stand alone.
   */
  readonly overlay?: boolean | undefined
  readonly focusable?: boolean | undefined
  /** Takes its text children as its label. */
  readonly setText?: ((node: any, text: string) => void) | undefined
  /** Its controlled value (`value`, `checked`, `selectedIndex`, `selectedRow`, `selectedId`). */
  readonly value?: {
    readonly read: (node: any) => unknown
    readonly write: (node: any, value: unknown) => void
    readonly coerce: (value: unknown) => unknown
  } | undefined
  readonly props?: Readonly<Record<string, (node: any, value: unknown, ctx: Ctx) => void>> | undefined
  readonly wire?: ((node: any, ctx: Ctx) => void) | undefined
}

const num = (value: unknown) => Number(value)
const bool = (value: unknown) => Boolean(value)

const flex = (widget: QWidget): QWidget => {
  const { FlexLayout } = nodegui()
  widget.setLayout(new FlexLayout())
  return widget
}

const range = (node: { setRange(min: number, max: number): void }, value: unknown, ctx: Ctx) => {
  const [min, max] = (value as readonly [number, number] | undefined) ?? [0, 99]
  ctx.suppress(() => node.setRange(min, max))
  // Setting a range clamps the value: put the Model's back.
  ctx.revert(node)
}

const icon = (node: { setIcon(icon: QIcon): void }, value: unknown) => {
  const { QIcon } = nodegui()
  node.setIcon(value === undefined ? new QIcon() : new QIcon(text(value)))
}

const iso = (date: QDate): string => date.toString("yyyy-MM-dd")

const isoDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/

export const parseIsoDate = (value: string): QDate | undefined => {
  const match = isoDatePattern.exec(value)
  if (match === null) return undefined
  const { QDate } = nodegui()
  const date = new QDate(Number(match[1]), Number(match[2]), Number(match[3]))
  return date.isValid() ? date : undefined
}

// -- data views: rebuilt from their props, keyed so selection survives ------

// Stock NodeGui deletes an item when its JavaScript wrapper is collected,
// even after a view took it: the view deletes it too, on a rebuild or when
// it's destroyed, and collecting the wrapper then crashes. Without the patch,
// the host keeps every item's wrapper, so it's never collected: the items are
// still freed, the wrappers leak.
const retained: Array<QTreeWidgetItem | QTableWidgetItem> = []
const owned = <A extends QTreeWidgetItem | QTableWidgetItem>(item: A): A => {
  if (!hasItemOwnership()) retained.push(item)
  return item
}

const treeIds = new WeakMap<QTreeWidget, Map<string, QTreeWidgetItem>>()
const treeExpanded = new WeakMap<QTreeWidget, Set<string>>()

const idOf = (item: QTreeWidgetItem | null | undefined): string => {
  if (item === null || item === undefined) return ""
  const { ItemDataRole } = nodegui()
  return item.data(0, ItemDataRole.UserRole).toString()
}

const validateTree = (nodes: ReadonlyArray<Qt.TreeNode>): void => {
  const ids = new Set<string>()
  const active = new Set<Qt.TreeNode>()
  const walk = (node: Qt.TreeNode) => {
    if (active.has(node)) throw new Error(`Circular tree node: ${Formatter.formatJson(node.id)}`)
    if (ids.has(node.id)) throw new Error(`Duplicate tree node id: ${Formatter.formatJson(node.id)}`)
    ids.add(node.id)
    active.add(node)
    for (const child of node.children ?? []) walk(child)
    active.delete(node)
  }
  for (const node of nodes) walk(node)
}

const buildTree = (tree: QTreeWidget, nodes: ReadonlyArray<Qt.TreeNode>): void => {
  validateTree(nodes)
  const { ItemDataRole, QTreeWidgetItem } = nodegui()
  const ids = new Map<string, QTreeWidgetItem>()
  const expanded = treeExpanded.get(tree) ?? new Set<string>()
  treeExpanded.set(tree, expanded)
  tree.clear()
  const add = (node: Qt.TreeNode, parent: QTreeWidgetItem | undefined) => {
    const cells = [...(node.cells ?? [node.label ?? ""])]
    const item = owned(parent === undefined ? new QTreeWidgetItem(cells) : new QTreeWidgetItem(parent, cells))
    item.setData(0, ItemDataRole.UserRole, node.id)
    if (parent === undefined) tree.addTopLevelItem(item)
    ids.set(node.id, item)
    for (const child of node.children ?? []) add(child, item)
    if (expanded.has(node.id)) item.setExpanded(true)
  }
  for (const node of nodes) add(node, undefined)
  treeIds.set(tree, ids)
}

const trayReasons = ["unknown", "context", "doubleClick", "trigger", "middleClick"] as const

// ---------------------------------------------------------------------------

let cachedKinds: Readonly<Record<string, Kind>> | undefined

export const getKinds = (): Readonly<Record<string, Kind>> => {
  if (cachedKinds !== undefined) return cachedKinds
  const {
    EchoMode,
    EditTrigger,
    Orientation,
    QAbstractItemViewSelectionBehavior,
    QAction,
    QCheckBox,
    QComboBox,
    QDateEdit,
    QDoubleSpinBox,
    QGroupBox,
    QKeySequence,
    QLabel,
    QLineEdit,
    QListWidget,
    QMainWindow,
    QMenu,
    QMenuBar,
    QPixmap,
    QPlainTextEdit,
    QProgressBar,
    QPushButton,
    QRadioButton,
    QScrollArea,
    QSlider,
    QSpinBox,
    QSystemTrayIcon,
    QTableWidget,
    QTableWidgetItem,
    QTabWidget,
    QTreeWidget,
    QWidget,
    SelectionMode,
    TextInteractionFlag,
    WindowModality
  } = nodegui()
  const textCursor = hasTextCursor()
  cachedKinds = {
    view: { create: () => flex(new QWidget()), holds: "flex" },

    scrollView: {
      create: (_props, ctx) => {
        const area = new QScrollArea()
        const content = flex(new QWidget())
        area.setWidgetResizable(true)
        area.setWidget(content)
        ctx.setContent(area, content)
        return area
      },
      holds: "flex",
      focusable: true
    },

    group: {
      create: () => flex(new QGroupBox()),
      holds: "flex",
      props: { title: (node: QGroupBox, value) => node.setTitle(text(value)) }
    },

    tabs: {
      create: () => new QTabWidget(),
      holds: "tabs",
      focusable: true,
      value: {
        read: (node: QTabWidget) => node.currentIndex(),
        write: (node: QTabWidget, value) => node.setCurrentIndex(value as number),
        coerce: num
      },
      wire: (node: QTabWidget, ctx) => {
        node.addEventListener("currentChanged", (index: number) => {
          if (ctx.suppressing()) return
          ctx.fire(node, "change", { index })
          ctx.edited(node)
        })
      }
    },

    // A page of `tabs`; its title is the tab's label (see the host).
    tab: { create: () => flex(new QWidget()), holds: "flex" },

    text: {
      create: () => new QLabel(),
      setText: (node: QLabel, value) => node.setText(value),
      props: {
        selectable: (node: QLabel, value) =>
          node.setTextInteractionFlags(
            (value === true
              ? TextInteractionFlag.TextSelectableByMouse | TextInteractionFlag.TextSelectableByKeyboard
              : TextInteractionFlag.LinksAccessibleByMouse) as TextInteractionFlag
          )
      }
    },

    image: {
      create: () => new QLabel(),
      props: {
        src: (node: QLabel, value) => {
          if (value === undefined) node.clear()
          else node.setPixmap(new QPixmap(text(value)))
        }
      }
    },

    button: {
      create: () => new QPushButton(),
      focusable: true,
      setText: (node: QPushButton, value) => node.setText(value),
      props: { icon },
      wire: (node: QPushButton, ctx) => {
        node.addEventListener("clicked", (checked: boolean) => {
          ctx.fire(node, "clicked", { checked })
        })
      }
    },

    checkbox: {
      create: () => new QCheckBox(),
      focusable: true,
      setText: (node: QCheckBox, value) => node.setText(value),
      value: {
        read: (node: QCheckBox) => node.isChecked(),
        write: (node: QCheckBox, value) => node.setChecked(value as boolean),
        coerce: bool
      },
      wire: (node: QCheckBox, ctx) => {
        // `clicked` is the user's; `toggled` also fires for setChecked.
        node.addEventListener("clicked", (checked: boolean) => {
          ctx.fire(node, "change", { checked })
          ctx.edited(node)
        })
      }
    },

    radio: {
      create: () => {
        const radio = new QRadioButton()
        // The Model decides which radio is on: Qt's own exclusivity would turn
        // the others off without an event to put back.
        radio.setAutoExclusive(false)
        return radio
      },
      focusable: true,
      setText: (node: QRadioButton, value) => node.setText(value),
      value: {
        read: (node: QRadioButton) => node.isChecked(),
        write: (node: QRadioButton, value) => node.setChecked(value as boolean),
        coerce: bool
      },
      wire: (node: QRadioButton, ctx) => {
        node.addEventListener("clicked", (checked: boolean) => {
          ctx.fire(node, "change", { checked })
          ctx.edited(node)
        })
      }
    },

    input: {
      create: () => new QLineEdit(),
      focusable: true,
      value: {
        read: (node: QLineEdit) => node.text(),
        write: (node: QLineEdit, value) => {
          const was = node.text()
          const next = value as string
          const cursor = node.cursorPosition()
          node.setText(next)
          node.setCursorPosition(cursor >= was.length ? next.length : Math.min(cursor, next.length))
        },
        coerce: text
      },
      props: {
        password: (node: QLineEdit, value) => node.setEchoMode(value === true ? EchoMode.Password : EchoMode.Normal)
      },
      wire: (node: QLineEdit, ctx) => {
        // `textEdited` is the user's; `textChanged` also fires for setText.
        node.addEventListener("textEdited", (value: string) => {
          ctx.fire(node, "input", { value })
          ctx.edited(node)
        })
        node.addEventListener("returnPressed", () => {
          ctx.fire(node, "enter", { value: node.text() })
        })
      }
    },

    textarea: {
      create: () => new QPlainTextEdit(),
      focusable: true,
      value: {
        read: (node: QPlainTextEdit) => node.toPlainText(),
        write: (node: QPlainTextEdit, value) => {
          const next = value as string
          // Stock NodeGui has no text cursor binding (this repo's patch adds
          // one): without it, the caret moves to the start.
          if (!textCursor) return node.setPlainText(next)
          const was = node.toPlainText()
          const cursor = node.cursorPosition()
          node.setPlainText(next)
          node.setCursorPosition(cursor >= was.length ? next.length : Math.min(cursor, next.length))
        },
        coerce: text
      },
      wire: (node: QPlainTextEdit, ctx) => {
        node.addEventListener("textChanged", () => {
          if (ctx.suppressing()) return
          ctx.fire(node, "input", { value: node.toPlainText() })
          ctx.edited(node)
        })
      }
    },

    select: {
      create: () => new QComboBox(),
      focusable: true,
      value: {
        read: (node: QComboBox) => node.currentIndex(),
        write: (node: QComboBox, value) => node.setCurrentIndex(value as number),
        coerce: num
      },
      props: {
        options: (node: QComboBox, value, ctx) => {
          ctx.suppress(() => {
            node.clear()
            node.addItems([...((value as ReadonlyArray<string> | undefined) ?? [])])
          })
          ctx.revert(node)
        }
      },
      wire: (node: QComboBox, ctx) => {
        // `activated` is the user's; `currentIndexChanged` also fires for code.
        node.addEventListener("activated", (index: number) => {
          ctx.fire(node, "change", { index, text: node.itemText(index) })
          ctx.edited(node)
        })
      }
    },

    slider: {
      create: () => {
        const slider = new QSlider()
        slider.setOrientation(Orientation.Horizontal)
        return slider
      },
      focusable: true,
      value: {
        read: (node: QSlider) => node.value(),
        write: (node: QSlider, value) => node.setValue(value as number),
        coerce: num
      },
      props: { range },
      wire: (node: QSlider, ctx) => {
        node.addEventListener("valueChanged", (value: number) => {
          if (ctx.suppressing()) return
          ctx.fire(node, "change", { value })
          ctx.edited(node)
        })
      }
    },

    spinBox: {
      create: (props) => {
        if (props.decimals === undefined) return new QSpinBox()
        const spin = new QDoubleSpinBox()
        spin.setDecimals(Number(props.decimals))
        return spin
      },
      focusable: true,
      value: {
        read: (node: QSpinBox) => node.value(),
        write: (node: QSpinBox, value) => node.setValue(value as number),
        coerce: num
      },
      props: {
        range,
        // Fixed when created, by the widget's class.
        decimals: (node: QSpinBox | QDoubleSpinBox, value) => {
          if (node instanceof QDoubleSpinBox && value !== undefined) node.setDecimals(Number(value))
        }
      },
      wire: (node: QSpinBox, ctx) => {
        node.addEventListener("valueChanged", (value: number) => {
          if (ctx.suppressing()) return
          ctx.fire(node, "change", { value })
          ctx.edited(node)
        })
      }
    },

    progress: {
      create: () => new QProgressBar(),
      value: {
        read: (node: QProgressBar) => node.value(),
        write: (node: QProgressBar, value) => node.setValue(value as number),
        coerce: num
      },
      props: {
        range,
        format: (node: QProgressBar, value) => {
          node.setTextVisible(value !== "")
          if (value === undefined) node.resetFormat()
          else node.setFormat(text(value))
        }
      }
    },

    dateInput: {
      create: () => {
        const edit = new QDateEdit()
        edit.setCalendarPopup(true)
        edit.setDisplayFormat("yyyy-MM-dd")
        return edit
      },
      focusable: true,
      value: {
        read: (node: QDateEdit) => iso(node.date()),
        write: (node: QDateEdit, value) => {
          const parsed = parseIsoDate(value as string)
          if (parsed !== undefined) node.setDate(parsed)
        },
        coerce: text
      },
      wire: (node: QDateEdit, ctx) => {
        node.addEventListener("dateChanged", () => {
          if (ctx.suppressing()) return
          ctx.fire(node, "change", { value: iso(node.date()) })
          ctx.edited(node)
        })
      }
    },

    list: {
      create: () => new QListWidget(),
      focusable: true,
      value: {
        read: (node: QListWidget) => node.currentRow(),
        write: (node: QListWidget, value) => node.setCurrentRow(value as number),
        coerce: num
      },
      props: {
        items: (node: QListWidget, value, ctx) => {
          ctx.suppress(() => {
            node.clear()
            node.addItems([...((value as ReadonlyArray<string> | undefined) ?? [])])
          })
          ctx.revert(node)
        }
      },
      wire: (node: QListWidget, ctx) => {
        node.addEventListener("currentRowChanged", (index: number) => {
          if (ctx.suppressing()) return
          ctx.fire(node, "change", { index })
          ctx.edited(node)
        })
        node.addEventListener("itemActivated", () => {
          ctx.fire(node, "activate", { index: node.currentRow() })
        })
      }
    },

    table: {
      create: () => {
        const table = new QTableWidget(0, 0)
        table.setEditTriggers(EditTrigger.NoEditTriggers)
        table.setSelectionBehavior(QAbstractItemViewSelectionBehavior.SelectRows)
        table.setSelectionMode(SelectionMode.SingleSelection)
        return table
      },
      focusable: true,
      value: {
        read: (node: QTableWidget) => node.currentRow(),
        write: (node: QTableWidget, value) => {
          if ((value as number) < 0) node.clearSelection()
          node.setCurrentCell(value as number, 0)
        },
        coerce: num
      },
      props: {
        columns: (node: QTableWidget, value, ctx) => {
          const columns = (value as ReadonlyArray<string> | undefined) ?? []
          ctx.suppress(() => {
            node.setColumnCount(columns.length)
            node.setHorizontalHeaderLabels([...columns])
          })
        },
        rows: (node: QTableWidget, value, ctx) => {
          const rows = (value as ReadonlyArray<ReadonlyArray<string>> | undefined) ?? []
          ctx.suppress(() => {
            node.setRowCount(rows.length)
            Arr.forEach(
              rows,
              (cells, r) => Arr.forEach(cells, (cell, c) => node.setItem(r, c, owned(new QTableWidgetItem(cell))))
            )
          })
          ctx.revert(node)
        }
      },
      wire: (node: QTableWidget, ctx) => {
        node.addEventListener("currentCellChanged", (row: number, _column: number, previous: number) => {
          if (ctx.suppressing() || row === previous) return
          ctx.fire(node, "change", { row })
          ctx.edited(node)
        })
        node.addEventListener("cellActivated", (row: number) => {
          ctx.fire(node, "activate", { row })
        })
      }
    },

    tree: {
      create: () => {
        const tree = new QTreeWidget()
        tree.setHeaderHidden(true)
        return tree
      },
      focusable: true,
      // NodeGui's QTreeWidget has no current-item setter: selection stands in.
      value: {
        read: (node: QTreeWidget) => idOf(node.selectedItems()[0]),
        write: (node: QTreeWidget, value) => {
          for (const item of node.selectedItems()) item.setSelected(false)
          treeIds.get(node)?.get(value as string)?.setSelected(true)
        },
        coerce: text
      },
      props: {
        columns: (node: QTreeWidget, value) => {
          const columns = (value as ReadonlyArray<string> | undefined) ?? []
          node.setHeaderHidden(columns.length === 0)
          node.setColumnCount(Math.max(1, columns.length))
          if (columns.length > 0) node.setHeaderLabels([...columns])
        },
        nodes: (node: QTreeWidget, value, ctx) => {
          ctx.suppress(() => buildTree(node, (value as ReadonlyArray<Qt.TreeNode> | undefined) ?? []))
          ctx.revert(node)
        }
      },
      wire: (node: QTreeWidget, ctx) => {
        node.addEventListener("itemSelectionChanged", () => {
          if (ctx.suppressing()) return
          ctx.fire(node, "change", { id: idOf(node.selectedItems()[0]) })
          ctx.edited(node)
        })
        node.addEventListener("itemActivated", (item: QTreeWidgetItem | null) => {
          ctx.fire(node, "activate", { id: idOf(item) })
        })
        node.addEventListener("itemExpanded", (item: QTreeWidgetItem) => {
          if (!ctx.suppressing()) treeExpanded.get(node)?.add(idOf(item))
        })
        node.addEventListener("itemCollapsed", (item: QTreeWidgetItem) => {
          if (!ctx.suppressing()) treeExpanded.get(node)?.delete(idOf(item))
        })
      }
    },

    // -- windows and menus ------------------------------------------------------

    window: {
      create: (_props, ctx) => {
        const window = new QMainWindow()
        const root = flex(new QWidget())
        window.setCentralWidget(root)
        ctx.setContent(window, root)
        return window
      },
      holds: "flex",
      overlay: true,
      props: {
        title: (node: QMainWindow, value) => node.setWindowTitle(text(value)),
        size: (node: QMainWindow, value) => {
          const [width, height] = (value as readonly [number, number] | undefined) ?? [480, 320]
          node.resize(width, height)
        },
        modal: (node: QMainWindow, value) =>
          node.setProperty("windowModality", value === true ? WindowModality.ApplicationModal : WindowModality.NonModal)
      }
    },

    menuBar: { create: () => new QMenuBar(), holds: "menu", overlay: true },

    menu: {
      create: () => new QMenu(),
      holds: "menu",
      props: {
        title: (node: QMenu, value) => node.setTitle(text(value)),
        icon
      }
    },

    contextMenu: { create: () => new QMenu(), holds: "menu", overlay: true },

    action: {
      create: () => new QAction(),
      setText: (node: QAction, value) => node.setText(value),
      value: {
        read: (node: QAction) => node.isChecked(),
        write: (node: QAction, value) => node.setChecked(value as boolean),
        coerce: bool
      },
      props: {
        shortcut: (node: QAction, value) => node.setShortcut(new QKeySequence(text(value))),
        checkable: (node: QAction, value) => node.setCheckable(value === true),
        icon
      },
      wire: (node: QAction, ctx) => {
        node.addEventListener("triggered", (checked: boolean) => {
          ctx.fire(node, "triggered", { checked })
          ctx.edited(node)
        })
      }
    },

    separator: {
      create: () => {
        const action = new QAction()
        action.setSeparator(true)
        return action
      }
    },

    trayIcon: {
      create: () => new QSystemTrayIcon(),
      holds: "tray",
      overlay: true,
      props: { icon },
      wire: (node: QSystemTrayIcon, ctx) => {
        node.addEventListener("activated", (reason: number) => {
          ctx.fire(node, "activate", { reason: trayReasons[reason] ?? "unknown" })
        })
      }
    }
  }
  return cachedKinds
}
