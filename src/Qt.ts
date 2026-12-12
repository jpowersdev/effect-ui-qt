/**
 * The Qt widget vocabulary for `effect/ui`: Qt tags on `h`, typed styles,
 * plain-data event payloads, controlled properties, the `Qt.Host` service and
 * refs typed by widget class.
 *
 * Define Qt components with `Qt.component`, which puts these tags on `h`, and
 * type reusable view functions with `Qt.H<Msg>`.
 *
 * @stability experimental
 * @since 0.1.0
 */
import type * as NG from "@nodegui/nodegui"
import * as Context from "effect/Context"
import * as Component from "effect/ui/Component"
import * as Renderer from "effect/ui/Renderer"
import * as View from "effect/ui/View"
import { entries as styleEntries } from "./internal/style.ts"

// ---------------------------------------------------------------------------
// Host service
// ---------------------------------------------------------------------------

/**
 * The layout bounds of a widget, in pixels relative to the window's content.
 *
 * @see {@link Host} `measure`, which returns it.
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface Rect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/**
 * A scroll target or delta for a `scrollView`, in pixels. A number is
 * vertical; an object sets both axes.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export type ScrollPosition = number | { readonly x: number; readonly y: number }

/**
 * Which clipboard to use. `"selection"` is the X11 / Wayland primary
 * selection.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export type ClipboardMode = "clipboard" | "selection"

/**
 * The Qt host marker and the imperative widget, clipboard, dialog and quit
 * operations that `QtCommand` uses.
 *
 * **Details**
 *
 * `QtHost.layer` and `QtHost.run` provide it for a real window.
 * `TestQtEvents.layer` provides a recording fake for tests, and `QtPlay` and
 * `QtTest.mount` provide one when none is present.
 *
 * Components don't call it directly: they return `QtCommand` Commands from
 * `update`, which resolve on the host.
 *
 * @stability experimental
 * @category services
 * @since 0.1.0
 */
export class Host extends Context.Service<Host, {
  readonly focus: (node: NG.QWidget) => void
  readonly blur: (node: NG.QWidget) => void
  readonly measure: (node: NG.QWidget) => Rect
  readonly scrollTo: (node: NG.QScrollArea, position: ScrollPosition) => void
  readonly scrollBy: (node: NG.QScrollArea, delta: ScrollPosition) => void
  readonly readClipboard: (mode: ClipboardMode) => string
  readonly writeClipboard: (text: string, mode: ClipboardMode) => void
  /**
   * Shows a file dialog and resolves with the chosen paths, empty when
   * cancelled. Aborting the signal closes the dialog.
   */
  readonly fileDialog: (options: FileDialogOptions, signal: AbortSignal) => Promise<ReadonlyArray<string>>
  /**
   * Shows a message box and resolves with the clicked button's index, or
   * `undefined` when it closes without one. Aborting the signal closes it.
   */
  readonly messageBox: (options: MessageBoxOptions, signal: AbortSignal) => Promise<number | undefined>
  readonly quit: () => void
}>()("@jpowersdev/effect-ui-qt/Qt/Host") {}

/**
 * What a file dialog picks: one existing file, several, a file name to save
 * to, or a directory.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export type FileDialogMode = "open" | "openMany" | "save" | "directory"

/**
 * Options for a file dialog shown through {@link Host}.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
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

/**
 * The icon a message box shows.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export type MessageBoxIcon = "none" | "information" | "warning" | "critical" | "question"

/**
 * Options for a message box shown through {@link Host}.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface MessageBoxOptions {
  readonly text: string
  readonly title?: string | undefined
  /**
   * Smaller text under `text`.
   */
  readonly detail?: string | undefined
  readonly icon?: MessageBoxIcon | undefined
  /**
   * Button labels, left to right as the desktop orders them. The first is the
   * default; the last cancels (Escape) when there are two or more.
   */
  readonly buttons: ReadonlyArray<string>
}

declare module "effect/ui/Command" {
  interface FrameworkServices {
    readonly QtHost: Host
  }
}

// ---------------------------------------------------------------------------
// Event payloads
// ---------------------------------------------------------------------------

/**
 * Plain-data payload for `keydown` events and `QtSubscription.onKeyPress`.
 *
 * **Details**
 *
 * - `key`: the lowercase key name (`"a"`, `"return"`, `"escape"`, `"f5"`,
 *   `"up"`), as `QtKeyboard.keyName` returns it.
 * - `text`: what the key types, empty when nothing.
 * - `ctrl`, `shift`, `alt`, `meta`: the modifiers held.
 * - `repeat`: whether the key is auto-repeating.
 * - `editable`: whether a text field had focus.
 *
 * @see `QtKeyboard` to match payloads against key bindings.
 * @stability experimental
 * @category events
 * @since 0.1.0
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

/**
 * Plain-data payload for `focus` and `blur` events.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface FocusPayload {}

/**
 * Plain-data payload for a `button`'s `clicked` event. `checked` is the
 * button's checked state after the click.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface ClickPayload {
  readonly checked: boolean
}

/**
 * Plain-data payload for text value events: an `input`'s `input` and
 * `enter`, a `textarea`'s `input`, and a `dateInput`'s `change`
 * (`"YYYY-MM-DD"`).
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface ValuePayload {
  readonly value: string
}

/**
 * Plain-data payload for a `checkbox` or `radio` `change` event.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface CheckedPayload {
  readonly checked: boolean
}

/**
 * Plain-data payload for a `select`'s `change` event: the chosen index and
 * its text.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface SelectPayload {
  readonly index: number
  readonly text: string
}

/**
 * Plain-data payload for a numeric value.
 *
 * **Gotchas**
 *
 * The `slider` and `spinBox` `change` events are typed with
 * {@link NumberPayload}, which has the same shape.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface SliderPayload {
  readonly value: number
}

/**
 * The mouse button a pointer event carries; `"none"` when no button is
 * involved, such as for a move.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export type MouseButton = "left" | "right" | "middle" | "none"

/**
 * Plain-data payload for pointer events: the position relative to the
 * element, the button and the modifiers held.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface PointerPayload {
  readonly x: number
  readonly y: number
  readonly button: MouseButton
  readonly ctrl: boolean
  readonly shift: boolean
  readonly alt: boolean
  readonly meta: boolean
}

/**
 * Plain-data payload for `wheel` events, in notches (fractions from
 * touchpads). Positive `deltaY` is away from the user.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface WheelPayload extends PointerPayload {
  readonly deltaX: number
  readonly deltaY: number
}

/**
 * Plain-data payload for `drop` events: the position relative to the
 * element, the local paths of dropped files, and dropped text.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface DropPayload {
  readonly x: number
  readonly y: number
  /** Local paths of dropped files. */
  readonly paths: ReadonlyArray<string>
  readonly text: string
}

/**
 * Plain-data payload for `dragenter` and `dragleave` events: the position
 * relative to the element.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface DragPayload {
  readonly x: number
  readonly y: number
}

/**
 * Plain-data payload for the `change` and `activate` events of a `list` or
 * `tabs`.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface IndexPayload {
  readonly index: number
}

/**
 * Plain-data payload for a `table`'s `change` and `activate` events.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface RowPayload {
  readonly row: number
}

/**
 * Plain-data payload for a `tree`'s `change` and `activate` events: the
 * node's {@link TreeNode} id.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface NodePayload {
  readonly id: string
}

/**
 * Plain-data payload for the numeric `change` event of a `slider` or
 * `spinBox`.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface NumberPayload {
  readonly value: number
}

/**
 * Plain-data payload for an `action`'s `triggered` event. `checked` is the
 * state of a checkable action after the trigger.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface TriggeredPayload {
  readonly checked: boolean
}

/**
 * Plain-data payload for a `trayIcon`'s `activated` event: why the icon was
 * activated.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface TrayPayload {
  readonly reason: "trigger" | "doubleClick" | "middleClick" | "context" | "unknown"
}

/**
 * Plain-data payload for a `window`'s `close` event, fired when the user asks
 * to close it.
 *
 * **Gotchas**
 *
 * With a `close` handler the window stays open: the app closes it by removing
 * it from the view. Without one, Qt hides it.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface ClosePayload {}

/**
 * Pointer and drop events every widget has.
 *
 * **Details**
 *
 * Each event reaches the innermost element with a handler, from the widget
 * under the pointer up, except `mouseenter` and `mouseleave`, which are the
 * element's own.
 *
 * **Gotchas**
 *
 * A widget that handles the mouse itself, such as a `button` or an `input`,
 * keeps its presses.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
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

/**
 * Events every widget has: focus, keys and the {@link PointerEvents}.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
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

/**
 * Events available on a specific Qt tag: {@link Events} plus the tag's own,
 * such as a `button`'s `clicked`.
 *
 * **Details**
 *
 * `action`, `trayIcon` and `window` have only their own event, and
 * `menuBar`, `menu`, `contextMenu` and `separator` have none.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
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

/**
 * A node of a `tree`: `label` for one column, or `cells` for several.
 *
 * **Details**
 *
 * The `id` identifies the node across changes, so a tree keeps nodes expanded
 * and selected while its nodes change, and `change` and `activate` carry it.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface TreeNode {
  readonly id: string
  readonly label?: string | undefined
  readonly cells?: ReadonlyArray<string> | undefined
  readonly children?: ReadonlyArray<TreeNode> | undefined
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

/**
 * A length in a {@link Style}: a number of pixels, or a percentage of the
 * parent.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export type Length = number | `${number}%`

/**
 * A colour in a {@link Style}: any Qt stylesheet colour, such as `"#334155"`,
 * or one from {@link palette}.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export type Color = string

/**
 * Styles accepted by `.style(...)`.
 *
 * **Details**
 *
 * Layout keys go to Yoga (NodeGui's FlexLayout): flex, alignment, position,
 * size, margin and padding. Padding on a container insets its children; on a
 * leaf widget (`text`, `button`, `input`…) it becomes the widget's content
 * margins.
 *
 * Every other key goes to the widget's Qt stylesheet. Removing a key restores
 * its default.
 *
 * **Gotchas**
 *
 * Styling a native control (`button`, `checkbox`, `select`) with box keys like
 * `border` or `backgroundColor` switches it from the desktop style to plain
 * stylesheet drawing; prefer colours from {@link palette} to stay on theme.
 *
 * @see {@link palette} for colours that follow the desktop's scheme.
 * @stability experimental
 * @category models
 * @since 0.1.0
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
  /**
   * Raw Qt stylesheet declarations, appended as written.
   */
  readonly qss?: string | undefined
}

/**
 * A Qt palette role, the argument to {@link palette}.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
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
 * Returns a colour from the desktop's palette, so a style follows the system
 * colour scheme, light or dark.
 *
 * **Example** (Following the colour scheme)
 *
 * ```ts import.meta.vitest
 * import { Qt } from "@jpowersdev/effect-ui-qt"
 *
 * Qt.palette("placeholder-text") // => "palette(placeholder-text)"
 * ```
 *
 * @see {@link PaletteRole} for the roles.
 * @stability experimental
 * @category constructors
 * @since 0.1.0
 */
export const palette = (role: PaletteRole): Color => `palette(${role})`

// ---------------------------------------------------------------------------
// Element builders
// ---------------------------------------------------------------------------

/**
 * Mapping from Qt tag name to the NodeGui widget class it creates, the type a
 * {@link ref} resolves to.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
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

/**
 * Content allowed inside a layout container: elements, child components,
 * slots and element builders, excluding plain text.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export type NoTextContent<Msg, R = never> =
  | View.Element<Msg, R>
  | View.Child<Msg, R>
  | View.Outlet
  | View.ElementBuilder<Msg, R, any, any>

/**
 * One child argument accepted by a {@link LayoutElement}. Strings and
 * `View.Text` are rejected at compile time and at runtime.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export type NoTextInput<Msg, R = never> =
  | NoTextContent<Msg, R>
  | false
  | null
  | undefined
  | ReadonlyArray<NoTextContent<Msg, R> | false | null | undefined>

type Mutable<A> = { -readonly [K in keyof A]: A[K] }

/**
 * Base builder for Qt elements, and the builder for tags without children
 * (`separator`).
 *
 * **Details**
 *
 * Its methods set props on the widget. Each one that names a widget class in
 * its `this` type applies only to tags of that class.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export class VoidElement<
  out Msg,
  out R = never,
  in out E = Record<string, unknown>,
  in out Node = unknown,
  out Tag extends string = string
> extends View.ElementBuilder<Msg, R, E, Node, Tag> {
  /**
   * Phantom: keeps the Qt builder type through `View.WithRequirements`.
   *
   * @since 0.1.0
   */
  declare readonly "~With"?: VoidElement<Msg, R | this["~Add"], E, Node, Tag>

  /**
   * Merges typed styles into the element's style. Repeated calls merge with
   * earlier calls; `undefined` removes a key.
   *
   * @since 0.1.0
   */
  style(style: Style): this {
    const next: Mutable<Style> = { ...(this.elementProps as { style?: Style }).style }
    for (const [key, value] of styleEntries(style)) {
      if (value === undefined) delete next[key as keyof Style]
      else (next as Record<string, unknown>)[key] = value
    }
    return this.prop("style", next)
  }

  /**
   * Sets whether the widget accepts input (`QWidget::enabled`).
   *
   * @since 0.1.0
   */
  enabled(enabled: boolean): this {
    return this.prop("enabled", enabled)
  }

  /**
   * Sets whether the widget is visible (`QWidget::visible`). A hidden widget
   * takes no space.
   *
   * @since 0.1.0
   */
  visible(visible: boolean): this {
    return this.prop("visible", visible)
  }

  /**
   * Sets the widget's tooltip (`QWidget::toolTip`).
   *
   * @since 0.1.0
   */
  tooltip(text: string): this {
    return this.prop("toolTip", text)
  }

  /**
   * Controls whether the widget holds keyboard focus, applied once the flush
   * commits.
   *
   * @since 0.1.0
   */
  focused(focused: boolean): this {
    return this.prop("focused", focused)
  }

  /**
   * Sets the controlled value of an `input` or `textarea` (text), `slider` or
   * `spinBox` (number), or `dateInput` (`"YYYY-MM-DD"`). A `progress` shows it.
   *
   * @since 0.1.0
   */
  value<
    N extends
      | NG.QLineEdit
      | NG.QPlainTextEdit
      | NG.QSlider
      | NG.QSpinBox
      | NG.QDoubleSpinBox
      | NG.QProgressBar
      | NG.QDateEdit
  >(
    this: VoidElement<Msg, R, E, N, Tag>,
    value: N extends NG.QLineEdit | NG.QPlainTextEdit | NG.QDateEdit ? string : number
  ): this {
    return this.prop("value", value) as any
  }

  /**
   * Sets the placeholder text of an `input` or `textarea`.
   *
   * @since 0.1.0
   */
  placeholder<N extends NG.QLineEdit | NG.QPlainTextEdit>(
    this: VoidElement<Msg, R, E, N, Tag>,
    placeholder: string
  ): this {
    return this.prop("placeholderText", placeholder) as any
  }

  /**
   * Makes an `input`, `textarea` or `spinBox` read-only.
   *
   * @since 0.1.0
   */
  readOnly<N extends NG.QLineEdit | NG.QPlainTextEdit | NG.QSpinBox | NG.QDoubleSpinBox>(
    this: VoidElement<Msg, R, E, N, Tag>,
    readOnly: boolean
  ): this {
    return this.prop("readOnly", readOnly) as any
  }

  /**
   * Masks an `input`'s text, for passwords.
   *
   * @since 0.1.0
   */
  password(this: VoidElement<Msg, R, E, NG.QLineEdit, Tag>, password: boolean): this {
    return this.prop("password", password) as any
  }

  /**
   * Sets the controlled state of a `checkbox`, `radio` or checkable `action`.
   *
   * @since 0.1.0
   */
  checked<N extends NG.QCheckBox | NG.QRadioButton | NG.QAction>(
    this: VoidElement<Msg, R, E, N, Tag>,
    checked: boolean
  ): this {
    return this.prop("checked", checked) as any
  }

  /**
   * Sets the items of a `select`.
   *
   * @since 0.1.0
   */
  options(this: VoidElement<Msg, R, E, NG.QComboBox, Tag>, options: ReadonlyArray<string>): this {
    return this.prop("options", options) as any
  }

  /**
   * Sets the controlled selected index of a `select`, `list` or `tabs`; -1
   * for none.
   *
   * @since 0.1.0
   */
  selectedIndex<N extends NG.QComboBox | NG.QListWidget | NG.QTabWidget>(
    this: VoidElement<Msg, R, E, N, Tag>,
    index: number
  ): this {
    return this.prop("selectedIndex", index) as any
  }

  /**
   * Sets the minimum and maximum of a `slider`, `spinBox` or `progress`.
   *
   * @since 0.1.0
   */
  range<N extends NG.QSlider | NG.QSpinBox | NG.QDoubleSpinBox | NG.QProgressBar>(
    this: VoidElement<Msg, R, E, N, Tag>,
    minimum: number,
    maximum: number
  ): this {
    return this.prop("range", [minimum, maximum]) as any
  }

  /**
   * Sets the step of a `slider` or `spinBox` for arrow keys.
   *
   * @since 0.1.0
   */
  step<N extends NG.QSlider | NG.QSpinBox | NG.QDoubleSpinBox>(
    this: VoidElement<Msg, R, E, N, Tag>,
    step: number
  ): this {
    return this.prop("singleStep", step) as any
  }

  /**
   * Sets a `spinBox`'s decimal places: with any, it takes fractions.
   *
   * **Gotchas**
   *
   * Whether the `spinBox` takes fractions is fixed when it's created: setting
   * `decimals` later on one created without it has no effect.
   *
   * @since 0.1.0
   */
  decimals(this: VoidElement<Msg, R, E, NG.QSpinBox | NG.QDoubleSpinBox, Tag>, decimals: number): this {
    return this.prop("decimals", decimals) as any
  }

  /**
   * Sets text before a `spinBox`'s number, such as `"$"`.
   *
   * @since 0.1.0
   */
  prefix(this: VoidElement<Msg, R, E, NG.QSpinBox | NG.QDoubleSpinBox, Tag>, prefix: string): this {
    return this.prop("prefix", prefix) as any
  }

  /**
   * Sets text after a `spinBox`'s number, such as `" px"`.
   *
   * @since 0.1.0
   */
  suffix(this: VoidElement<Msg, R, E, NG.QSpinBox | NG.QDoubleSpinBox, Tag>, suffix: string): this {
    return this.prop("suffix", suffix) as any
  }

  /**
   * Sets a `progress` bar's text: `%p` is the percentage, `%v` the value.
   * Empty hides it.
   *
   * @since 0.1.0
   */
  format(this: VoidElement<Msg, R, E, NG.QProgressBar, Tag>, format: string): this {
    return this.prop("format", format) as any
  }

  /**
   * Sets the image file an `image` shows.
   *
   * @since 0.1.0
   */
  src(this: VoidElement<Msg, R, E, NG.QLabel, "image">, path: string): this {
    return this.prop("src", path) as any
  }

  /**
   * Sets an icon file for a `button`, `action`, `menu` or `trayIcon`. Themed
   * icon names aren't supported.
   *
   * @since 0.1.0
   */
  icon<N extends NG.QPushButton | NG.QAction | NG.QMenu | NG.QSystemTrayIcon>(
    this: VoidElement<Msg, R, E, N, Tag>,
    path: string
  ): this {
    return this.prop("icon", path) as any
  }

  /**
   * Wraps a `text`'s lines at its width.
   *
   * @since 0.1.0
   */
  wordWrap(this: VoidElement<Msg, R, E, NG.QLabel, "text">, wrap: boolean): this {
    return this.prop("wordWrap", wrap) as any
  }

  /**
   * Lets the user select a `text`'s text with the mouse.
   *
   * @since 0.1.0
   */
  selectable(this: VoidElement<Msg, R, E, NG.QLabel, "text">, selectable: boolean): this {
    return this.prop("selectable", selectable) as any
  }

  /**
   * Sets the rows of a `list`.
   *
   * @since 0.1.0
   */
  items(this: VoidElement<Msg, R, E, NG.QListWidget, Tag>, items: ReadonlyArray<string>): this {
    return this.prop("items", items) as any
  }

  /**
   * Sets the header of a `table` or `tree`. A tree without one hides its
   * header.
   *
   * @since 0.1.0
   */
  columns<N extends NG.QTableWidget | NG.QTreeWidget>(
    this: VoidElement<Msg, R, E, N, Tag>,
    columns: ReadonlyArray<string>
  ): this {
    return this.prop("columns", columns) as any
  }

  /**
   * Sets the cells of a `table`, row by row.
   *
   * @since 0.1.0
   */
  rows(this: VoidElement<Msg, R, E, NG.QTableWidget, Tag>, rows: ReadonlyArray<ReadonlyArray<string>>): this {
    return this.prop("rows", rows) as any
  }

  /**
   * Sets the controlled selected row of a `table`; -1 for none.
   *
   * @since 0.1.0
   */
  selectedRow(this: VoidElement<Msg, R, E, NG.QTableWidget, Tag>, row: number): this {
    return this.prop("selectedRow", row) as any
  }

  /**
   * Sets the nodes of a `tree`. Node ids keep expansion and selection across
   * changes.
   *
   * @since 0.1.0
   */
  nodes(this: VoidElement<Msg, R, E, NG.QTreeWidget, Tag>, nodes: ReadonlyArray<TreeNode>): this {
    return this.prop("nodes", nodes) as any
  }

  /**
   * Sets the controlled selected node of a `tree`, by id; `""` for none.
   *
   * @since 0.1.0
   */
  selectedId(this: VoidElement<Msg, R, E, NG.QTreeWidget, Tag>, id: string): this {
    return this.prop("selectedId", id) as any
  }

  /**
   * Sets the title of a `group`, `tab`, `window` or `menu`.
   *
   * @since 0.1.0
   */
  title<N extends NG.QGroupBox | NG.QWidget | NG.QMainWindow | NG.QMenu>(
    this: VoidElement<Msg, R, E, N, Tag>,
    title: string
  ): this {
    return this.prop("title", title) as any
  }

  /**
   * Sets a `window`'s size, in pixels.
   *
   * @since 0.1.0
   */
  size(this: VoidElement<Msg, R, E, NG.QMainWindow, Tag>, width: number, height: number): this {
    return this.prop("size", [width, height]) as any
  }

  /**
   * Makes a `window` block the app's other windows while it's open.
   *
   * @since 0.1.0
   */
  modal(this: VoidElement<Msg, R, E, NG.QMainWindow, Tag>, modal: boolean): this {
    return this.prop("modal", modal) as any
  }

  /**
   * Sets an `action`'s key sequence, such as `"Ctrl+S"`. It shows in the
   * action's menu and is active while the window is.
   *
   * @since 0.1.0
   */
  shortcut(this: VoidElement<Msg, R, E, NG.QAction, Tag>, keys: string): this {
    return this.prop("shortcut", keys) as any
  }

  /**
   * Makes an `action` a toggle; use with `checked`.
   *
   * @since 0.1.0
   */
  checkable(this: VoidElement<Msg, R, E, NG.QAction, Tag>, checkable: boolean): this {
    return this.prop("checkable", checkable) as any
  }
}

/**
 * Builder for Qt containers, such as `view`, `scrollView`, `menu` and
 * `window`: element and component children only, no plain text.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export class LayoutElement<
  out Msg,
  out R = never,
  in out E = Record<string, unknown>,
  in out Node = unknown,
  out Tag extends string = string
> extends VoidElement<Msg, R, E, Node, Tag> {
  /**
   * Phantom: keeps `children` through `View.WithRequirements`.
   *
   * @since 0.1.0
   */
  declare readonly "~With"?: LayoutElement<Msg, R | this["~Add"], E, Node, Tag>

  /**
   * Adds element and child component children. Plain strings and `View.Text`
   * are rejected; wrap text in `h.text(...)`.
   *
   * @since 0.1.0
   */
  children<This, const C extends ReadonlyArray<NoTextInput<Msg, unknown>>>(
    this: This,
    ...inputs: C
  ): View.WithRequirements<This, View.Requirements<C[number]>>
  children(...inputs: ReadonlyArray<View.Input<Msg, unknown>>): unknown {
    return View.withNoTextContent(this, inputs, vocabulary)
  }
}

/**
 * One child argument accepted by a {@link WidgetElement}: its `contextMenu`.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export type ContextMenuInput<Msg, R = never> =
  | LayoutElement<Msg, R, any, any, "contextMenu">
  | false
  | null
  | undefined

/**
 * Builder for single widgets, such as `input` and `list`: their only child is
 * a `contextMenu`, which replaces the widget's own (a field's Cut, Copy and
 * Paste included).
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export class WidgetElement<
  out Msg,
  out R = never,
  in out E = Record<string, unknown>,
  in out Node = unknown,
  out Tag extends string = string
> extends VoidElement<Msg, R, E, Node, Tag> {
  /**
   * Phantom: keeps `children` through `View.WithRequirements`.
   *
   * @since 0.1.0
   */
  declare readonly "~With"?: WidgetElement<Msg, R | this["~Add"], E, Node, Tag>

  /**
   * Adds a `contextMenu` child.
   *
   * @since 0.1.0
   */
  children<This, const C extends ReadonlyArray<ContextMenuInput<Msg, unknown>>>(
    this: This,
    ...inputs: C
  ): View.WithRequirements<This, View.Requirements<C[number]>>
  children(...inputs: ReadonlyArray<View.Input<Msg, unknown>>): unknown {
    return View.withNoTextContent(this, inputs, vocabulary)
  }
}

/**
 * Builder for widgets whose label comes from their text children: `text`,
 * `button`, `checkbox`, `radio` and `action`.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export class TextElement<
  out Msg,
  out R = never,
  in out E = Record<string, unknown>,
  in out Node = unknown,
  out Tag extends string = string
> extends VoidElement<Msg, R, E, Node, Tag> {
  /**
   * Phantom: keeps `children` through `View.WithRequirements`.
   *
   * @since 0.1.0
   */
  declare readonly "~With"?: TextElement<Msg, R | this["~Add"], E, Node, Tag>

  /**
   * Adds text children, which become the widget's label.
   *
   * @since 0.1.0
   */
  children<This, const C extends ReadonlyArray<View.Input<Msg, unknown>>>(
    this: This,
    ...inputs: C
  ): View.WithRequirements<This, View.Requirements<C[number]>>
  children(...inputs: ReadonlyArray<View.Input<Msg, unknown>>): unknown {
    return View.withContent(this, inputs)
  }
}

/**
 * Tags whose children are elements: layout containers, menus, windows and
 * the tray icon.
 *
 * @stability experimental
 * @category vocabulary
 * @since 0.1.0
 */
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
/**
 * Tags whose text children are their label.
 *
 * @stability experimental
 * @category vocabulary
 * @since 0.1.0
 */
export const textParents = ["text", "button", "checkbox", "radio", "action"] as const
/**
 * Single widget tags: their only children are a `contextMenu`.
 *
 * @stability experimental
 * @category vocabulary
 * @since 0.1.0
 */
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
/**
 * Tags that take no children.
 *
 * @stability experimental
 * @category vocabulary
 * @since 0.1.0
 */
export const voidTags = ["separator"] as const

/**
 * A layout tag name.
 *
 * @stability experimental
 * @category vocabulary
 * @since 0.1.0
 */
export type LayoutTag = typeof layoutTags[number]
/**
 * A tag name whose text children are its label.
 *
 * @stability experimental
 * @category vocabulary
 * @since 0.1.0
 */
export type TextParentTag = typeof textParents[number]
/**
 * A single widget tag name.
 *
 * @stability experimental
 * @category vocabulary
 * @since 0.1.0
 */
export type WidgetTag = typeof widgetTags[number]
/**
 * A tag name without children.
 *
 * @stability experimental
 * @category vocabulary
 * @since 0.1.0
 */
export type VoidTag = typeof voidTags[number]
/**
 * Any built-in Qt tag name.
 *
 * @stability experimental
 * @category vocabulary
 * @since 0.1.0
 */
export type TagName = LayoutTag | TextParentTag | WidgetTag | VoidTag

/**
 * The element builders the Qt vocabulary adds to `h`.
 *
 * @stability experimental
 * @category vocabulary
 * @since 0.1.0
 */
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

/**
 * The type-level Qt vocabulary: its tags and its {@link Host}.
 *
 * @stability experimental
 * @category vocabulary
 * @since 0.1.0
 */
export interface Elements extends View.Elements {
  readonly Tags: Tags<this["Msg"]>
  readonly Host: Host
}

/**
 * The type of `h` in reusable Qt view functions, outside a component
 * definition.
 *
 * **Example** (Typing a reusable view function)
 *
 * ```ts
 * import type { Qt } from "@jpowersdev/effect-ui-qt"
 *
 * const section = (h: Qt.H<any>, title: string) =>
 *   h.text.style({ fontWeight: "bold", marginTop: 12 }).children(title)
 * ```
 *
 * @stability experimental
 * @category utility types
 * @since 0.1.0
 */
export type H<Msg> = View.WithTags<Msg, unknown, Elements>

/**
 * The vocabulary name matched against a renderer host's elements.
 *
 * @stability experimental
 * @category vocabulary
 * @since 0.1.0
 */
export const name = "qt"

const makeTags = (): Readonly<Record<string, VoidElement<any, any, any, any, any>>> => {
  const out: Record<string, VoidElement<any, any, any, any, any>> = {}
  for (const tag of layoutTags) out[tag] = View.shorthand(new LayoutElement(tag))
  for (const tag of textParents) out[tag] = View.shorthand(new TextElement(tag))
  for (const tag of widgetTags) out[tag] = new WidgetElement(tag)
  for (const tag of voidTags) out[tag] = new VoidElement(tag)
  return out
}

/**
 * Root element builders installed on `h`.
 *
 * @stability experimental
 * @category vocabulary
 * @since 0.1.0
 */
export const tags: Readonly<Record<string, VoidElement<any, any, any, any, any>>> = makeTags()

/**
 * Standalone Qt vocabulary value for `Component.define({ elements })`.
 *
 * @see {@link component}, which supplies it.
 * @stability experimental
 * @category vocabulary
 * @since 0.1.0
 */
export const vocabulary: View.Vocabulary<Elements> = {
  name,
  tags,
  textParents
}

/**
 * Defines a component with the Qt vocabulary already supplied, equivalent to
 * `Component.define({ ...options, elements: Qt.vocabulary })`.
 *
 * **Example** (Defining and running a counter)
 *
 * ```ts
 * import { Qt, QtHost } from "@jpowersdev/effect-ui-qt"
 * import { Effect, Schema } from "effect"
 * import { UiSchema } from "effect/ui"
 *
 * const Msg = UiSchema.TaggedEnum({ Clicked: {} })
 *
 * const Counter = Qt.component({
 *   name: "Counter",
 *   model: Schema.Struct({ count: Schema.Finite }),
 *   message: Msg
 * }).make({
 *   init: () => ({ count: 0 }),
 *   update: { Clicked: ($) => $.evolve({ count: (n) => n + 1 }) },
 *   view: (h, model) =>
 *     h.view.style({ padding: 24 }).children(
 *       h.button.on("clicked", Msg.Clicked()).children(`Clicked ${model.count}`)
 *     )
 * })
 *
 * QtHost.run(Counter, {}).pipe(Effect.runFork)
 * ```
 *
 * @stability experimental
 * @category constructors
 * @since 0.1.0
 */
export const component: Component.Define<Elements> = Component.withElements(vocabulary)

/**
 * Declares a ref typed to the NodeGui widget of `tag`, for `QtCommand`
 * Commands such as `focus`, `measure` and `scrollTo`.
 *
 * **Example** (Focusing a field)
 *
 * ```ts
 * import { Qt, QtCommand } from "@jpowersdev/effect-ui-qt"
 *
 * const draft = Qt.ref("draft", "input")
 *
 * // In a view: h.input.ref(draft)
 * // In update: $.run(QtCommand.focus(draft, () => Msg.Done()))
 * ```
 *
 * @see {@link TagNodeMap} for the widget class of each tag.
 * @stability experimental
 * @category refs
 * @since 0.1.0
 */
export const ref = <K extends TagName>(name: string, _tag: K): Renderer.Ref<TagNodeMap[K]> =>
  Renderer.ref<TagNodeMap[K]>(name)
