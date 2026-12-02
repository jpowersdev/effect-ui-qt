/**
 * The Qt widget vocabulary for `@effect/ui`: Qt tags on `h`, typed styles,
 * plain-data event payloads, controlled properties and the `Qt.Host` service.
 *
 * Define Qt components with `Qt.component`, which puts these tags on `h`, and
 * type reusable view functions with `Qt.H<Msg>`.
 *
 * @stability experimental
 * @since 0.0.0
 */
import * as Component from "@effect/ui/Component"
import * as Renderer from "@effect/ui/Renderer"
import * as View from "@effect/ui/View"
import type * as NG from "@nodegui/nodegui"
import * as Context from "effect/Context"

// ---------------------------------------------------------------------------
// Host service
// ---------------------------------------------------------------------------

/** The layout bounds of a widget, in pixels relative to the window's content. */
export interface Rect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** A scroll target for a `scrollView`, in pixels. A number is vertical. */
export type ScrollPosition = number | { readonly x: number; readonly y: number }

/** Which clipboard: `"selection"` is the X11/Wayland primary selection. */
export type ClipboardMode = "clipboard" | "selection"

/**
 * The Qt host marker and the imperative operations `QtCommand` uses.
 * Provided by `QtHost` (and by the testing layers).
 *
 * @category services
 */
export class Host extends Context.Service<Host, {
  readonly focus: (node: NG.QWidget) => void
  readonly blur: (node: NG.QWidget) => void
  readonly measure: (node: NG.QWidget) => Rect
  readonly scrollTo: (node: NG.QScrollArea, position: ScrollPosition) => void
  readonly scrollBy: (node: NG.QScrollArea, delta: ScrollPosition) => void
  readonly readClipboard: (mode: ClipboardMode) => string
  readonly writeClipboard: (text: string, mode: ClipboardMode) => void
  /** Shows a file dialog. Resolves with the chosen paths, empty when cancelled. */
  readonly fileDialog: (options: FileDialogOptions, signal: AbortSignal) => Promise<ReadonlyArray<string>>
  /** Shows a message box. Resolves with the clicked button's index, if any. */
  readonly messageBox: (options: MessageBoxOptions, signal: AbortSignal) => Promise<number | undefined>
  readonly quit: () => void
}>()("@jpowersdev/effect-ui-qt/Qt/Host") {}

/** What a file dialog picks. */
export type FileDialogMode = "open" | "openMany" | "save" | "directory"

/** Options for a file dialog. */
export interface FileDialogOptions {
  readonly mode: FileDialogMode
  readonly title?: string | undefined
  /** The directory, or file, it starts at. */
  readonly directory?: string | undefined
  /** Qt name filters, such as `"Images (*.png *.jpg);;All files (*)"`. */
  readonly filter?: string | undefined
  /** Added to a saved file's name when the user types none, such as `"json"`. */
  readonly defaultSuffix?: string | undefined
}

/** A message box's icon. */
export type MessageBoxIcon = "none" | "information" | "warning" | "critical" | "question"

/** Options for a message box. */
export interface MessageBoxOptions {
  readonly text: string
  readonly title?: string | undefined
  /** Smaller text under `text`. */
  readonly detail?: string | undefined
  readonly icon?: MessageBoxIcon | undefined
  /**
   * Button labels, left to right as the desktop orders them. The first is the
   * default; the last cancels (Escape) when there are two or more.
   */
  readonly buttons: ReadonlyArray<string>
}

declare module "@effect/ui/Command" {
  interface FrameworkServices {
    readonly QtHost: Host
  }
}

// ---------------------------------------------------------------------------
// Event payloads
// ---------------------------------------------------------------------------

/**
 * A key press. `key` is a lowercase name (`"a"`, `"return"`, `"escape"`,
 * `"f5"`, `"up"`), `text` what the key types, if anything. `editable` is
 * whether a text field had focus.
 */
export interface KeyPayload {
  readonly key: string
  readonly text: string
  readonly ctrl: boolean
  readonly shift: boolean
  readonly alt: boolean
  readonly meta: boolean
  readonly repeat: boolean
  readonly editable: boolean
}

/** Payload for `focus` and `blur`. */
export interface FocusPayload {}

/** Payload for a button's `clicked`. */
export interface ClickPayload {
  readonly checked: boolean
}

/** Payload for text value events (`input`, `enter`). */
export interface ValuePayload {
  readonly value: string
}

/** Payload for a checkbox's `change`. */
export interface CheckedPayload {
  readonly checked: boolean
}

/** Payload for a select's `change`. */
export interface SelectPayload {
  readonly index: number
  readonly text: string
}

/** Payload for a slider's `change`. */
export interface SliderPayload {
  readonly value: number
}

/** A mouse button. */
export type MouseButton = "left" | "right" | "middle" | "none"

/** A pointer event: where, relative to the element, with which button and modifiers. */
export interface PointerPayload {
  readonly x: number
  readonly y: number
  readonly button: MouseButton
  readonly ctrl: boolean
  readonly shift: boolean
  readonly alt: boolean
  readonly meta: boolean
}

/** A wheel turn, in notches (fractions from touchpads). Positive `deltaY` is away from the user. */
export interface WheelPayload extends PointerPayload {
  readonly deltaX: number
  readonly deltaY: number
}

/** Files or text dropped on an element. */
export interface DropPayload {
  readonly x: number
  readonly y: number
  /** Local paths of dropped files. */
  readonly paths: ReadonlyArray<string>
  readonly text: string
}

/** Payload for `dragenter`. */
export interface DragPayload {
  readonly x: number
  readonly y: number
}

/** Payload for an `index` change (`list`, `tabs`). */
export interface IndexPayload {
  readonly index: number
}

/** Payload for a `table` row change. */
export interface RowPayload {
  readonly row: number
}

/** Payload for a `tree` node change. */
export interface NodePayload {
  readonly id: string
}

/** Payload for a numeric `change` (`slider`, `spinBox`). */
export interface NumberPayload {
  readonly value: number
}

/** Payload for an `action`'s `triggered`. */
export interface TriggeredPayload {
  readonly checked: boolean
}

/** Why a tray icon was activated. */
export interface TrayPayload {
  readonly reason: "trigger" | "doubleClick" | "middleClick" | "context" | "unknown"
}

/** Payload for a `window`'s `close`: the user asked to close it. */
export interface ClosePayload {}

/**
 * Pointer and drop events every widget has. Each reaches the innermost
 * element with a handler, from the widget under the pointer up, except
 * `mouseenter` and `mouseleave`, which are the element's own. A widget that
 * handles the mouse itself (a button, a field) keeps its presses.
 */
export interface PointerEvents {
  readonly mousedown: PointerPayload
  readonly mouseup: PointerPayload
  /** A press and release on the element. A `button` has `clicked` too. */
  readonly click: PointerPayload
  readonly doubleclick: PointerPayload
  /** Moves over the element, pressed or not. */
  readonly mousemove: PointerPayload
  readonly mouseenter: PointerPayload
  readonly mouseleave: PointerPayload
  readonly wheel: WheelPayload
  /** Files or text dragged over the element, which accepts them. */
  readonly dragenter: DragPayload
  readonly dragleave: DragPayload
  readonly drop: DropPayload
}

/** Events every widget has. */
export interface Events extends PointerEvents {
  readonly focus: FocusPayload
  readonly blur: FocusPayload
  /**
   * A key pressed while focus is in this element: it goes to the innermost
   * element with a handler, from the focused widget up, before the focused
   * widget handles it. `preventDefault` stops that handling, such as a text
   * field typing the key.
   */
  readonly keydown: KeyPayload
}

/** Events per tag. */
export type EventsOf<K extends string> = K extends "button" ? Events & { readonly clicked: ClickPayload }
  : K extends "checkbox" | "radio" ? Events & { readonly change: CheckedPayload }
  : K extends "input" ? Events & { readonly input: ValuePayload; readonly enter: ValuePayload }
  : K extends "textarea" ? Events & { readonly input: ValuePayload }
  : K extends "select" ? Events & { readonly change: SelectPayload }
  : K extends "slider" | "spinBox" ? Events & { readonly change: NumberPayload }
  : K extends "dateInput" ? Events & { readonly change: ValuePayload }
  : K extends "list" | "tabs" ? Events & { readonly change: IndexPayload; readonly activate: IndexPayload }
  : K extends "table" ? Events & { readonly change: RowPayload; readonly activate: RowPayload }
  : K extends "tree" ? Events & { readonly change: NodePayload; readonly activate: NodePayload }
  : K extends "action" ? { readonly triggered: TriggeredPayload }
  : K extends "trayIcon" ? { readonly activated: TrayPayload }
  : K extends "window" ? { readonly close: ClosePayload }
  : K extends "menuBar" | "menu" | "contextMenu" | "separator" ? {}
  : Events

/** A `tree` node: `label` for one column, or `cells` for several. */
export interface TreeNode {
  readonly id: string
  readonly label?: string | undefined
  readonly cells?: ReadonlyArray<string> | undefined
  readonly children?: ReadonlyArray<TreeNode> | undefined
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

/** A length: a number of pixels, or a percentage of the parent. */
export type Length = number | `${number}%`

/** A colour: any Qt stylesheet colour, such as `"#334155"` or {@link palette}. */
export type Color = string

/**
 * Styles accepted by `.style(...)`.
 *
 * **Details**
 *
 * Layout keys go to Yoga (NodeGui's FlexLayout): flex, alignment, position,
 * size, margin and padding. Padding on a container insets its children; on a
 * leaf widget (text, button, input…) it becomes the widget's content margins.
 *
 * Every other key goes to the widget's Qt stylesheet. Styling a native
 * control (button, checkbox, select) with box keys like `border` or
 * `backgroundColor` switches it from the Plasma style to plain stylesheet
 * drawing; prefer colours from {@link palette} to stay on theme.
 *
 * Removing a key restores the default.
 */
export interface Style {
  readonly flex?: number | undefined
  readonly flexGrow?: number | undefined
  readonly flexShrink?: number | undefined
  readonly flexBasis?: Length | "auto" | undefined
  readonly flexDirection?: "row" | "column" | "row-reverse" | "column-reverse" | undefined
  readonly flexWrap?: "no-wrap" | "wrap" | "wrap-reverse" | undefined
  readonly justifyContent?:
    | "flex-start"
    | "center"
    | "flex-end"
    | "space-between"
    | "space-around"
    | "space-evenly"
    | undefined
  readonly alignItems?: "auto" | "flex-start" | "center" | "flex-end" | "stretch" | "baseline" | undefined
  readonly alignSelf?: "auto" | "flex-start" | "center" | "flex-end" | "stretch" | "baseline" | undefined
  readonly alignContent?:
    | "auto"
    | "flex-start"
    | "center"
    | "flex-end"
    | "stretch"
    | "space-between"
    | "space-around"
    | undefined
  readonly position?: "relative" | "absolute" | undefined
  readonly top?: Length | undefined
  readonly right?: Length | undefined
  readonly bottom?: Length | undefined
  readonly left?: Length | undefined
  readonly width?: Length | undefined
  readonly height?: Length | undefined
  readonly minWidth?: Length | undefined
  readonly minHeight?: Length | undefined
  readonly maxWidth?: Length | undefined
  readonly maxHeight?: Length | undefined
  readonly margin?: Length | undefined
  readonly marginTop?: Length | undefined
  readonly marginRight?: Length | undefined
  readonly marginBottom?: Length | undefined
  readonly marginLeft?: Length | undefined
  readonly marginHorizontal?: Length | undefined
  readonly marginVertical?: Length | undefined
  readonly padding?: number | undefined
  readonly paddingTop?: number | undefined
  readonly paddingRight?: number | undefined
  readonly paddingBottom?: number | undefined
  readonly paddingLeft?: number | undefined
  readonly paddingHorizontal?: number | undefined
  readonly paddingVertical?: number | undefined

  readonly color?: Color | undefined
  readonly backgroundColor?: Color | undefined
  readonly selectionColor?: Color | undefined
  readonly selectionBackgroundColor?: Color | undefined
  readonly border?: string | undefined
  readonly borderColor?: Color | undefined
  readonly borderWidth?: number | undefined
  readonly borderStyle?: "none" | "solid" | "dashed" | "dotted" | undefined
  readonly borderRadius?: number | undefined
  readonly fontSize?: number | undefined
  readonly fontWeight?: number | "normal" | "bold" | undefined
  readonly fontStyle?: "normal" | "italic" | undefined
  readonly fontFamily?: string | undefined
  readonly textDecoration?: "none" | "underline" | "line-through" | undefined
  /** Raw Qt stylesheet declarations, appended as written. */
  readonly qss?: string | undefined
}

/** A Qt palette role, usable as a colour in a {@link Style}. */
export type PaletteRole =
  | "window"
  | "window-text"
  | "base"
  | "alternate-base"
  | "text"
  | "placeholder-text"
  | "button"
  | "button-text"
  | "bright-text"
  | "highlight"
  | "highlighted-text"
  | "accent"
  | "link"
  | "link-visited"
  | "light"
  | "midlight"
  | "mid"
  | "dark"
  | "shadow"

/**
 * A colour from the desktop's palette, so a style follows the Plasma colour
 * scheme, light or dark: `.style({ color: Qt.palette("placeholder-text") })`.
 */
export const palette = (role: PaletteRole): Color => `palette(${role})`

// ---------------------------------------------------------------------------
// Element builders
// ---------------------------------------------------------------------------

/** Mapping from tag to its NodeGui widget class. */
export interface TagNodeMap {
  readonly view: NG.QWidget
  readonly scrollView: NG.QScrollArea
  readonly text: NG.QLabel
  readonly button: NG.QPushButton
  readonly checkbox: NG.QCheckBox
  readonly input: NG.QLineEdit
  readonly textarea: NG.QPlainTextEdit
  readonly select: NG.QComboBox
  readonly slider: NG.QSlider
  readonly image: NG.QLabel
  readonly group: NG.QGroupBox
  readonly tabs: NG.QTabWidget
  readonly tab: NG.QWidget
  readonly radio: NG.QRadioButton
  readonly spinBox: NG.QSpinBox | NG.QDoubleSpinBox
  readonly progress: NG.QProgressBar
  readonly dateInput: NG.QDateEdit
  readonly list: NG.QListWidget
  readonly table: NG.QTableWidget
  readonly tree: NG.QTreeWidget
  readonly window: NG.QMainWindow
  readonly menuBar: NG.QMenuBar
  readonly menu: NG.QMenu
  readonly contextMenu: NG.QMenu
  readonly action: NG.QAction
  readonly separator: NG.QAction
  readonly trayIcon: NG.QSystemTrayIcon
}

export type NoTextContent<Msg, R = never> =
  | View.Element<Msg, R>
  | View.Child<Msg, R>
  | View.Outlet
  | View.ElementBuilder<Msg, R, any, any>

export type NoTextInput<Msg, R = never> =
  | NoTextContent<Msg, R>
  | false
  | null
  | undefined
  | ReadonlyArray<NoTextContent<Msg, R> | false | null | undefined>

type Mutable<A> = { -readonly [K in keyof A]: A[K] }

/** A Qt element builder. */
export class VoidElement<
  out Msg,
  out R = never,
  in out E = Record<string, unknown>,
  in out Node = unknown,
  out Tag extends string = string
> extends View.ElementBuilder<Msg, R, E, Node, Tag> {
  declare readonly "~With"?: VoidElement<Msg, R | this["~Add"], E, Node, Tag>

  /** Merges into the element's style. `undefined` removes a key. */
  style(style: Style): this {
    const next: Mutable<Style> = { ...(this.elementProps as { style?: Style }).style }
    for (const [key, value] of Object.entries(style)) {
      if (value === undefined) delete next[key as keyof Style]
      else (next as Record<string, unknown>)[key] = value
    }
    return this.prop("style", next)
  }

  /** `QWidget::enabled`. */
  enabled(enabled: boolean): this {
    return this.prop("enabled", enabled)
  }

  /** `QWidget::visible`. A hidden widget takes no space. */
  visible(visible: boolean): this {
    return this.prop("visible", visible)
  }

  /** `QWidget::toolTip`. */
  tooltip(text: string): this {
    return this.prop("toolTip", text)
  }

  /** Controls keyboard focus. Applied once the flush commits. */
  focused(focused: boolean): this {
    return this.prop("focused", focused)
  }

  /**
   * The controlled value of an `input` or `textarea` (text), `slider` or
   * `spinBox` (number), or `dateInput` (`"YYYY-MM-DD"`). A `progress` shows it.
   */
  value<N extends NG.QLineEdit | NG.QPlainTextEdit | NG.QSlider | NG.QSpinBox | NG.QDoubleSpinBox | NG.QProgressBar | NG.QDateEdit>(
    this: VoidElement<Msg, R, E, N, Tag>,
    value: N extends NG.QLineEdit | NG.QPlainTextEdit | NG.QDateEdit ? string : number
  ): this {
    return this.prop("value", value) as any
  }

  /** The placeholder of an `input` or `textarea`. */
  placeholder<N extends NG.QLineEdit | NG.QPlainTextEdit>(
    this: VoidElement<Msg, R, E, N, Tag>,
    placeholder: string
  ): this {
    return this.prop("placeholderText", placeholder) as any
  }

  /** Makes an `input`, `textarea` or `spinBox` read-only. */
  readOnly<N extends NG.QLineEdit | NG.QPlainTextEdit | NG.QSpinBox | NG.QDoubleSpinBox>(
    this: VoidElement<Msg, R, E, N, Tag>,
    readOnly: boolean
  ): this {
    return this.prop("readOnly", readOnly) as any
  }

  /** Masks an `input`'s text, for passwords. */
  password(this: VoidElement<Msg, R, E, NG.QLineEdit, Tag>, password: boolean): this {
    return this.prop("password", password) as any
  }

  /** The controlled state of a `checkbox`, `radio` or checkable `action`. */
  checked<N extends NG.QCheckBox | NG.QRadioButton | NG.QAction>(
    this: VoidElement<Msg, R, E, N, Tag>,
    checked: boolean
  ): this {
    return this.prop("checked", checked) as any
  }

  /** The items of a `select`. */
  options(this: VoidElement<Msg, R, E, NG.QComboBox, Tag>, options: ReadonlyArray<string>): this {
    return this.prop("options", options) as any
  }

  /** The controlled selected index of a `select`, `list` or `tabs`; -1 for none. */
  selectedIndex<N extends NG.QComboBox | NG.QListWidget | NG.QTabWidget>(
    this: VoidElement<Msg, R, E, N, Tag>,
    index: number
  ): this {
    return this.prop("selectedIndex", index) as any
  }

  /** The range of a `slider`, `spinBox` or `progress`. */
  range<N extends NG.QSlider | NG.QSpinBox | NG.QDoubleSpinBox | NG.QProgressBar>(
    this: VoidElement<Msg, R, E, N, Tag>,
    minimum: number,
    maximum: number
  ): this {
    return this.prop("range", [minimum, maximum]) as any
  }

  /** The step of a `slider` or `spinBox` for arrow keys. */
  step<N extends NG.QSlider | NG.QSpinBox | NG.QDoubleSpinBox>(this: VoidElement<Msg, R, E, N, Tag>, step: number): this {
    return this.prop("singleStep", step) as any
  }

  /** Decimal places: a `spinBox` with any takes fractions. Fixed once created. */
  decimals(this: VoidElement<Msg, R, E, NG.QSpinBox | NG.QDoubleSpinBox, Tag>, decimals: number): this {
    return this.prop("decimals", decimals) as any
  }

  /** Text before a `spinBox`'s number, such as `"$"`. */
  prefix(this: VoidElement<Msg, R, E, NG.QSpinBox | NG.QDoubleSpinBox, Tag>, prefix: string): this {
    return this.prop("prefix", prefix) as any
  }

  /** Text after a `spinBox`'s number, such as `" px"`. */
  suffix(this: VoidElement<Msg, R, E, NG.QSpinBox | NG.QDoubleSpinBox, Tag>, suffix: string): this {
    return this.prop("suffix", suffix) as any
  }

  /** A `progress` bar's text: `%p` is the percentage, `%v` the value. Empty hides it. */
  format(this: VoidElement<Msg, R, E, NG.QProgressBar, Tag>, format: string): this {
    return this.prop("format", format) as any
  }

  /** The image file an `image` shows. */
  src(this: VoidElement<Msg, R, E, NG.QLabel, "image">, path: string): this {
    return this.prop("src", path) as any
  }

  /** An icon file for a `button`, `action`, `menu` or `trayIcon`. Themed names aren't supported. */
  icon<N extends NG.QPushButton | NG.QAction | NG.QMenu | NG.QSystemTrayIcon>(
    this: VoidElement<Msg, R, E, N, Tag>,
    path: string
  ): this {
    return this.prop("icon", path) as any
  }

  /** Wraps a `text`'s lines at its width. */
  wordWrap(this: VoidElement<Msg, R, E, NG.QLabel, "text">, wrap: boolean): this {
    return this.prop("wordWrap", wrap) as any
  }

  /** Lets the user select a `text`'s text with the mouse. */
  selectable(this: VoidElement<Msg, R, E, NG.QLabel, "text">, selectable: boolean): this {
    return this.prop("selectable", selectable) as any
  }

  /** The rows of a `list`. */
  items(this: VoidElement<Msg, R, E, NG.QListWidget, Tag>, items: ReadonlyArray<string>): this {
    return this.prop("items", items) as any
  }

  /** The header of a `table` or `tree`. A tree without one hides its header. */
  columns<N extends NG.QTableWidget | NG.QTreeWidget>(
    this: VoidElement<Msg, R, E, N, Tag>,
    columns: ReadonlyArray<string>
  ): this {
    return this.prop("columns", columns) as any
  }

  /** The cells of a `table`, row by row. */
  rows(this: VoidElement<Msg, R, E, NG.QTableWidget, Tag>, rows: ReadonlyArray<ReadonlyArray<string>>): this {
    return this.prop("rows", rows) as any
  }

  /** The controlled selected row of a `table`; -1 for none. */
  selectedRow(this: VoidElement<Msg, R, E, NG.QTableWidget, Tag>, row: number): this {
    return this.prop("selectedRow", row) as any
  }

  /** The nodes of a `tree`. Ids keep expansion and selection across changes. */
  nodes(this: VoidElement<Msg, R, E, NG.QTreeWidget, Tag>, nodes: ReadonlyArray<TreeNode>): this {
    return this.prop("nodes", nodes) as any
  }

  /** The controlled selected node of a `tree`, by id; `""` for none. */
  selectedId(this: VoidElement<Msg, R, E, NG.QTreeWidget, Tag>, id: string): this {
    return this.prop("selectedId", id) as any
  }

  /** The title of a `group`, `tab`, `window` or `menu`. */
  title<N extends NG.QGroupBox | NG.QWidget | NG.QMainWindow | NG.QMenu>(
    this: VoidElement<Msg, R, E, N, Tag>,
    title: string
  ): this {
    return this.prop("title", title) as any
  }

  /** A `window`'s size. */
  size(this: VoidElement<Msg, R, E, NG.QMainWindow, Tag>, width: number, height: number): this {
    return this.prop("size", [width, height]) as any
  }

  /** Makes a `window` block the app's other windows while it's open. */
  modal(this: VoidElement<Msg, R, E, NG.QMainWindow, Tag>, modal: boolean): this {
    return this.prop("modal", modal) as any
  }

  /** An `action`'s key sequence, such as `"Ctrl+S"`. Shown in its menu, and active with the window. */
  shortcut(this: VoidElement<Msg, R, E, NG.QAction, Tag>, keys: string): this {
    return this.prop("shortcut", keys) as any
  }

  /** Makes an `action` a toggle; use with `checked`. */
  checkable(this: VoidElement<Msg, R, E, NG.QAction, Tag>, checkable: boolean): this {
    return this.prop("checkable", checkable) as any
  }
}

/** A container: element and component children only, no raw text. */
export class LayoutElement<
  out Msg,
  out R = never,
  in out E = Record<string, unknown>,
  in out Node = unknown,
  out Tag extends string = string
> extends VoidElement<Msg, R, E, Node, Tag> {
  declare readonly "~With"?: LayoutElement<Msg, R | this["~Add"], E, Node, Tag>

  children<This, const C extends ReadonlyArray<NoTextInput<Msg, unknown>>>(
    this: This,
    ...inputs: C
  ): View.WithRequirements<This, View.Requirements<C[number]>>
  children(...inputs: ReadonlyArray<View.Input<Msg, unknown>>): unknown {
    return View.withNoTextContent(this, inputs, vocabulary)
  }
}

/** What a {@link WidgetElement} takes as children: its context menu. */
export type ContextMenuInput<Msg, R = never> =
  | LayoutElement<Msg, R, any, any, "contextMenu">
  | false
  | null
  | undefined

/**
 * A single widget, such as an `input` or a `list`: its only children are a
 * `contextMenu`, which replaces the widget's own (a field's Cut, Copy and
 * Paste included).
 */
export class WidgetElement<
  out Msg,
  out R = never,
  in out E = Record<string, unknown>,
  in out Node = unknown,
  out Tag extends string = string
> extends VoidElement<Msg, R, E, Node, Tag> {
  declare readonly "~With"?: WidgetElement<Msg, R | this["~Add"], E, Node, Tag>

  children<This, const C extends ReadonlyArray<ContextMenuInput<Msg, unknown>>>(
    this: This,
    ...inputs: C
  ): View.WithRequirements<This, View.Requirements<C[number]>>
  children(...inputs: ReadonlyArray<View.Input<Msg, unknown>>): unknown {
    return View.withNoTextContent(this, inputs, vocabulary)
  }
}

/** A widget whose text comes from its text children (QLabel, QPushButton, QCheckBox). */
export class TextElement<
  out Msg,
  out R = never,
  in out E = Record<string, unknown>,
  in out Node = unknown,
  out Tag extends string = string
> extends VoidElement<Msg, R, E, Node, Tag> {
  declare readonly "~With"?: TextElement<Msg, R | this["~Add"], E, Node, Tag>

  children<This, const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    this: This,
    ...inputs: C
  ): View.WithRequirements<This, View.Requirements<C[number]>>
  children(...inputs: ReadonlyArray<View.Input<Msg, unknown>>): unknown {
    return View.withContent(this, inputs)
  }
}

/** Tags whose children are elements: layout containers, and menus and windows. */
export const layoutTags = [
  "view",
  "scrollView",
  "group",
  "tabs",
  "tab",
  "window",
  "menuBar",
  "menu",
  "contextMenu",
  "trayIcon"
] as const
/** Tags whose text children are their label. */
export const textParents = ["text", "button", "checkbox", "radio", "action"] as const
/** Single widgets: their only children are a `contextMenu`. */
export const widgetTags = [
  "input",
  "textarea",
  "select",
  "slider",
  "image",
  "spinBox",
  "progress",
  "dateInput",
  "list",
  "table",
  "tree"
] as const
/** Tags without children. */
export const voidTags = ["separator"] as const

export type LayoutTag = typeof layoutTags[number]
export type TextParentTag = typeof textParents[number]
export type WidgetTag = typeof widgetTags[number]
export type VoidTag = typeof voidTags[number]
export type TagName = LayoutTag | TextParentTag | WidgetTag | VoidTag

export type Tags<Msg> =
  & {
    readonly [K in LayoutTag]: View.Shorthand<LayoutElement<Msg, never, EventsOf<K>, TagNodeMap[K], K>>
  }
  & {
    readonly [K in TextParentTag]: View.Shorthand<TextElement<Msg, never, EventsOf<K>, TagNodeMap[K], K>>
  }
  & {
    readonly [K in WidgetTag]: WidgetElement<Msg, never, EventsOf<K>, TagNodeMap[K], K>
  }
  & {
    readonly [K in VoidTag]: VoidElement<Msg, never, EventsOf<K>, TagNodeMap[K], K>
  }

export interface Elements extends View.Elements {
  readonly Tags: Tags<this["Msg"]>
  readonly Host: Host
}

/** Type of `h` in reusable Qt view functions. */
export type H<Msg> = View.WithTags<Msg, unknown, Elements>

export const name = "qt"

const makeTags = (): Readonly<Record<string, VoidElement<any, any, any, any, any>>> => {
  const out: Record<string, VoidElement<any, any, any, any, any>> = {}
  for (const tag of layoutTags) out[tag] = View.shorthand(new LayoutElement(tag))
  for (const tag of textParents) out[tag] = View.shorthand(new TextElement(tag))
  for (const tag of widgetTags) out[tag] = new WidgetElement(tag)
  for (const tag of voidTags) out[tag] = new VoidElement(tag)
  return out
}

export const tags: Readonly<Record<string, VoidElement<any, any, any, any, any>>> = makeTags()

export const vocabulary: View.Vocabulary<Elements> = {
  name,
  tags,
  textParents
}

/** Defines a component whose `h` carries the Qt vocabulary. */
export const component: Component.Define<Elements> = Component.withElements(vocabulary)

/** A ref typed by the tag's widget class. */
export const ref = <K extends TagName>(name: string, _tag: K): Renderer.Ref<TagNodeMap[K]> =>
  Renderer.ref<TagNodeMap[K]>(name)
