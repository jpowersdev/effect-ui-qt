/**
 * The Qt host for `effect/ui`: mounts a component tree into a NodeGui
 * `QMainWindow`, maps elements onto Qt widgets laid out by NodeGui's
 * FlexLayout, keeps controlled widgets in step with the Model, bridges window
 * events to `QtSubscription`, and owns the window's lifecycle.
 *
 * Most apps need only {@link run}. {@link layer} provides the same window as a
 * Layer to mount into yourself, and {@link makeHost}, {@link openWindow} and
 * {@link makeWindowServices} are the pieces both are built from, such as for a
 * test harness.
 *
 * @stability experimental
 * @since 0.1.0
 */
import type {
  FlexLayout,
  QAction,
  QClipboardMode,
  QDialog,
  QGroupBox,
  QMainWindow,
  QMenuBar,
  QObject,
  QScrollArea,
  QSizePolicyPolicy,
  QSystemTrayIcon,
  QTabWidget,
  QWidget
} from "@nodegui/nodegui"
import * as Arr from "effect/Array"
import * as Context from "effect/Context"
import * as Deferred from "effect/Deferred"
import * as Effect from "effect/Effect"
import * as Equal from "effect/Equal"
import * as Exit from "effect/Exit"
import * as Layer from "effect/Layer"
import * as Option from "effect/Option"
import type * as AsyncResult from "effect/reactivity/AsyncResult"
import * as Rec from "effect/Record"
import type * as Scope from "effect/Scope"
import * as Str from "effect/String"
import type * as Component from "effect/ui/Component"
import * as Renderer from "effect/ui/Renderer"
import type * as View from "effect/ui/View"
import * as Dialogs from "./internal/dialogs.ts"
import { type Ctx, getKinds, type Kind } from "./internal/kinds.ts"
import { attachFlexLayout, isAlive, isLoaded, loadNodeGui, nodegui, releaseFlexLayout } from "./internal/nodegui.ts"
import * as Pointer from "./internal/pointer.ts"
import * as Style from "./internal/style.ts"
import { text } from "./internal/text.ts"
import { makeWindowStack, type WindowStack } from "./internal/windows.ts"
import * as Qt from "./Qt.ts"
import * as QtKeyboard from "./QtKeyboard.ts"
import * as QtSubscription from "./QtSubscription.ts"

// ---------------------------------------------------------------------------
// Node model
// ---------------------------------------------------------------------------

/**
 * A text node. Qt has no free-standing text: its string is folded into its
 * parent's label (`text`, `button`, `checkbox`, `radio`, `action`). Inside a
 * container it isn't shown, as the vocabulary rejects raw text there; the
 * renderer still places empty text nodes as anchors, which only need to keep
 * their position.
 */
class TextSlot {
  text: string
  constructor(text: string) {
    this.text = text
  }
}

/** A Qt object the host made: a widget, an action or a tray icon. */
type Obj = QWidget | QAction | QSystemTrayIcon

type HostNode = Obj | TextSlot

type Parent = Obj

const isObj = (node: unknown): node is Obj => {
  const { QAction, QSystemTrayIcon, QWidget } = nodegui()
  return node instanceof QWidget || node instanceof QAction || node instanceof QSystemTrayIcon
}

const isEditable = (node: QWidget | undefined): boolean => {
  const { QLineEdit, QPlainTextEdit } = nodegui()
  return node instanceof QLineEdit || node instanceof QPlainTextEdit
}

const setterOf = (name: string): string => `set${Str.capitalize(name)}`

/** The props that carry a kind's controlled value. */
const valueProps: ReadonlySet<string> = new Set(["value", "checked", "selectedIndex", "selectedRow", "selectedId"])

/** Defaults restored when a setter-backed prop is removed (`undefined`). */
const setterDefaults: Readonly<Record<string, unknown>> = {
  enabled: true,
  toolTip: "",
  placeholderText: "",
  readOnly: false,
  singleStep: 1,
  prefix: "",
  suffix: "",
  wordWrap: false
}

// Per-root activation stacks so dialogs never cross between independent roots.
const windowStacks = new WeakMap<QMainWindow, WindowStack>()
const stackFor = (window: QMainWindow | undefined): WindowStack => {
  if (window === undefined) return makeWindowStack()
  let stack = windowStacks.get(window)
  if (stack === undefined) {
    stack = makeWindowStack()
    windowStacks.set(window, stack)
  }
  return stack
}

const isTraceEnabled = (): boolean => {
  // oxlint-disable-next-line effecttsgo/process-env -- a debugging switch, read when a host is made, outside any fiber
  const raw = process.env.QT_HOST_TRACE
  if (raw === undefined) return false
  const normalized = Str.toLowerCase(Str.trim(raw))
  return normalized !== "" && normalized !== "0" && normalized !== "false"
}

// Keys that lay out a scrollView's children apply to its content widget.
const contentKeys: ReadonlySet<string> = new Set([
  "flexDirection",
  "flexWrap",
  "justifyContent",
  "alignItems",
  "alignContent",
  "padding",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "paddingHorizontal",
  "paddingVertical"
])

// For a widget Qt holds to the height it prefers (a vertical size policy of
// Fixed), the horizontal policy its class sets for itself.
const fixedHeight = (node: QWidget): QSizePolicyPolicy | undefined => {
  const { QAbstractSpinBox, QComboBox, QLineEdit, QPushButton, QSizePolicyPolicy } = nodegui()
  return node instanceof QPushButton || node instanceof QAbstractSpinBox
    ? QSizePolicyPolicy.Minimum
    : node instanceof QLineEdit
    ? QSizePolicyPolicy.Expanding
    : node instanceof QComboBox
    ? QSizePolicyPolicy.Preferred
    : undefined
}

// NodeGui scopes an inline style to the widget's objectName (`#name`), and
// names a widget that has none with a cuid2 id, which takes it about 85 µs:
// most of the cost of styling a widget. So the host names a styled widget
// itself, from a counter. The name must differ from every other widget's
// that can hold it, as `#name` also selects a widget inside with that name,
// so one counter serves every host (each window has its own), and a random
// prefix keeps apart the names of a second copy of this module.
// oxlint-disable-next-line effecttsgo/crypto-random-uuid -- a constant picked once as the module loads, outside any fiber
const stylePrefix = `__style_${Str.slice(crypto.randomUUID(), 0, 8)}_`
let styleNames = 0
const nextName = (): string => `${stylePrefix}${++styleNames}`

interface Styled {
  style: Qt.Style | undefined
  visible: boolean
  yogaKeys: ReadonlySet<string> | undefined
  /** Whether the widget has an inline stylesheet to clear. */
  styled: boolean
  /** The Yoga properties its stylesheet sets, through NodeGui's preprocessing. */
  prefixed: ReadonlySet<string> | undefined
}

// ---------------------------------------------------------------------------
// Renderer.Host
// ---------------------------------------------------------------------------

/**
 * Options accepted by {@link makeHost}.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface MakeHostOptions {
  /** Receives the mount's `Head.title` each time it changes. */
  readonly onTitle?: ((title: string) => void) | undefined
  /** The window the tree mounts into, which takes a `menuBar` outside any `window` element. */
  readonly window?: QMainWindow | undefined
  /** Hears each node the host creates, with its tag, such as for a test to find actions and windows. */
  readonly onCreate?: ((node: object, tag: string) => void) | undefined
  /** Hears each node the host frees, and each node of its subtree, before Qt deletes them. */
  readonly onFree?: ((node: object) => void) | undefined
  /**
   * Deletes a removed node, in place of the host's `deleteLater`. For a
   * harness that pumps Qt's events itself, as `QtTest` does: Qt's own event
   * loop never runs there, so a deferred delete never happens. It must not
   * delete the node before the event that removed it has been delivered.
   */
  readonly dispose?: ((node: QObject) => void) | undefined
}

/**
 * Builds a `Renderer.Host` over NodeGui widgets.
 *
 * **When to use**
 *
 * Use to mount into a window you open yourself, as `QtTest` does, together
 * with {@link openWindow} and {@link makeWindowServices}.
 *
 * **Details**
 *
 * The host keeps the node tree itself and lays widgets out with NodeGui's
 * FlexLayout. It implements the optional `visible`, `unmounting`, `hot` and
 * `removeChildren` hooks. With the `QT_HOST_TRACE` environment variable set
 * (to a value other than `""`, `"0"` or `"false"`), it logs each
 * `insertBefore` and `remove` call the renderer makes to stderr.
 *
 * @see {@link layer} and {@link run}, which build a host for a window they open.
 * @stability experimental
 * @category constructors
 * @since 0.1.0
 */
export const makeHost = (options?: MakeHostOptions): Renderer.Host<HostNode> => {
  const host = makeUntracedHost(options)
  return isTraceEnabled() ? traced(host) : host
}

const makeUntracedHost = (options?: MakeHostOptions): Renderer.Host<HostNode> => {
  const {
    ContextMenuPolicy,
    FlexLayout,
    QAction,
    QGroupBox,
    QIcon,
    QKeyEvent,
    QMainWindow,
    QMenu,
    QMenuBar,
    QPoint,
    QScrollArea,
    QSizePolicyPolicy,
    QSystemTrayIcon,
    QTabWidget,
    QWidget,
    ScrollBarPolicy,
    WidgetEventTypes
  } = nodegui()
  const kinds = getKinds()
  const windows = stackFor(options?.window)
  // The renderer reads structure back (`parentOf`, `nextOf`), so the host
  // keeps the tree itself: Qt only sees widgets, and NodeGui can't list a
  // layout's children.
  const parents = new WeakMap<HostNode, Parent>()
  const children = new WeakMap<Parent, Array<HostNode>>()
  const tags = new WeakMap<object, string>()
  const styled = new WeakMap<QWidget, Styled>()
  const lastProp = new WeakMap<object, Map<string, unknown>>()
  // Where a container's children go, when not the widget itself.
  const content = new WeakMap<object, QWidget>()
  const scrollAreas = new Set<QScrollArea>()
  const tabTitles = new WeakMap<object, string>()

  // Controlled values: what the Model last asked for, per node.
  const wanted = new WeakMap<object, unknown>()
  const pendingRevert = new Set<Obj>()
  const pendingFocus = new Map<QWidget, boolean>()
  const removed = new Set<Obj>()
  // Menus whose entries changed, rebuilt at commit.
  const dirtyMenus = new Set<Obj>()
  const menuEntries = new WeakMap<object, Array<QAction>>()
  // Windows, menu bars and tray icons: shown or attached at commit.
  const overlays = new Set<Obj>()
  const shown = new WeakSet<object>()
  const menuBars = new WeakMap<QMainWindow, QMenuBar>()
  const menuBarOwner = new WeakMap<QMenuBar, QMainWindow>()
  // Windows the host itself closes, so their close isn't offered for veto.
  const closing = new WeakSet<QMainWindow>()
  const contextMenuHosts = new WeakSet<QWidget>()
  // Mount containers whose painting `unmounting` paused.
  const frozen = new Set<QWidget>()
  // Widgets hidden with `visible(false)`, and those whose subtree changed while
  // they were (see `touched`), to lay out again when they're shown.
  const hidden = new Set<QWidget>()
  const stale = new Set<QWidget>()
  const reshown = new Set<QWidget>()
  // Fields let grow to the height their style gives them (see `fitHeight`).
  const tallFields = new WeakSet<QWidget>()
  let suppressed = 0
  let focused: QWidget | undefined
  let lastTitle: string | undefined

  const thaw = (container: QWidget): void => {
    if (!frozen.delete(container)) return
    // The window may be deleted by now, and its container with it: NodeGui
    // clears a wrapper when Qt deletes its object.
    if (!isAlive(container)) return
    container.setUpdatesEnabled(true)
  }

  const kindOf = (node: unknown): Kind | undefined => {
    const tag = typeof node === "object" && node !== null ? tags.get(node) : undefined
    return tag === undefined ? undefined : kinds[tag]
  }

  /** How `parent` holds children. A mount's root is a flex container. */
  const holdsOf = (parent: Parent) =>
    tags.has(parent) ? kindOf(parent)?.holds : parent instanceof QWidget ? "flex" : undefined

  const childrenOf = (parent: Parent): Array<HostNode> => {
    let list = children.get(parent)
    if (list === undefined) {
      list = []
      children.set(parent, list)
    }
    return list
  }

  const syncText = (node: Obj): void => {
    const setText = kindOf(node)?.setText
    if (setText === undefined) return
    let text = ""
    for (const child of childrenOf(node)) {
      if (child instanceof TextSlot) text += child.text
    }
    setText(node, text)
  }

  const contentOf = (node: QWidget): QWidget => content.get(node) ?? node

  const layoutOf = (node: QWidget): FlexLayout | undefined => {
    const layout = contentOf(node).layout()
    return layout instanceof FlexLayout ? layout : undefined
  }

  /** Whether `node` is in a mounted tree: its topmost ancestor is a mount's root. */
  const isAttached = (node: HostNode): boolean => {
    let at: HostNode = node
    for (let up = parents.get(at); up !== undefined; up = parents.get(at)) at = up
    return at !== node && at instanceof QWidget && !tags.has(at)
  }

  /** The window a node shows in: its nearest `window` element, else the mount's. */
  const windowOf = (node: HostNode): QMainWindow | undefined => {
    for (let at = parents.get(node); at !== undefined; at = parents.get(at)) {
      if (at instanceof QMainWindow) return at
    }
    return options?.window
  }

  // -- context for kinds ----------------------------------------------------

  const suppress = <A>(f: () => A): A => {
    suppressed++
    try {
      return f()
    } finally {
      suppressed--
    }
  }

  /** Writes a controlled value without firing the widget's own events. */
  const write = (node: Obj, value: unknown): void => {
    const kind = kindOf(node)?.value
    if (kind === undefined || kind.read(node) === value) return
    suppress(() => kind.write(node, value))
  }

  const revert = (node: Obj): void => {
    if (wanted.has(node)) write(node, wanted.get(node))
  }

  // An edit the Model didn't follow is put back once its event has run.
  let revertScheduled = false
  const flushReverts = (): void => {
    revertScheduled = false
    for (const node of pendingRevert) revert(node)
    pendingRevert.clear()
  }
  const edited = (node: Obj): void => {
    if (!wanted.has(node)) return
    pendingRevert.add(node)
    if (!revertScheduled) {
      revertScheduled = true
      queueMicrotask(flushReverts)
    }
  }

  // -- events ---------------------------------------------------------------
  //
  // Each node's signals are wired once, when it's created, and pointer events
  // when it first has a handler for one. An event reads the handlers along
  // the path from its node up: the ones `setEvents` gave.
  // `Renderer.HostEvents.connect` would serve the same lookup without storing
  // them, but the runtime doesn't call it yet.

  const events = new WeakMap<HostNode, Renderer.Events>()
  // Nodes the host has freed: forgotten, and deleted once Qt's event loop is
  // back in control. Until then Qt can still send them events.
  const freed = new WeakSet<object>()
  // Whether any element has a keydown handler, so key presses are skipped
  // until one does.
  let keyListening = false

  const along = (node: HostNode): ReadonlyArray<Renderer.Events | undefined> => {
    const found: Array<Renderer.Events | undefined> = []
    for (let at: HostNode | undefined = node; at !== undefined; at = parents.get(at)) found.push(events.get(at))
    return found
  }

  /**
   * Dispatches `name` from `node`. A bubbling event goes to the innermost
   * element from `node` up with a handler for it; any other only to `node`.
   * True when a handler produced a message.
   */
  const fire = (
    node: HostNode,
    name: string,
    payload: unknown,
    bubbles = false,
    prevent?: () => void
  ): boolean => {
    const found = bubbles ? along(node) : [events.get(node)]
    for (const entry of found) {
      const handler = entry?.handlers[name]
      if (entry === undefined || handler === undefined) continue
      if (entry.options[name]?.preventDefault === "always") prevent?.()
      return entry.dispatch(name, handler, payload, (options) => {
        if (options.preventDefault === true) prevent?.()
      })
    }
    return false
  }

  const ctx: Ctx = {
    fire,
    edited,
    suppress,
    suppressing: () => suppressed > 0,
    revert,
    setContent: (node, widget) => content.set(node, widget)
  }

  // Focus and keys, on the widgets that can take focus.
  const wireFocus = (node: QWidget): void => {
    node.addEventListener(WidgetEventTypes.FocusIn, () => {
      if (freed.has(node)) return
      focused = node
      fire(node, "focus", {})
    })
    node.addEventListener(WidgetEventTypes.FocusOut, () => {
      if (focused === node) focused = undefined
      if (freed.has(node)) return
      fire(node, "blur", {})
    })
    node.addEventListener(WidgetEventTypes.KeyPress, (native: any) => {
      // Qt passes a key the focused widget ignores up to its parents, which
      // may be focusable too: handle it once, where it started.
      if (!keyListening || focused !== node) return
      const key = new QKeyEvent(native)
      const payload = QtKeyboard.payload(key.key(), key.modifiers(), key.text(), key.isAutoRepeat(), isEditable(node))
      fire(node, "keydown", payload, true, () => {
        key.accept()
        node.setEventProcessed(true)
      })
    })
  }

  // A `window` element: its close button asks the app, if it listens.
  const wireWindow = (window: QMainWindow): void => {
    window.addEventListener(WidgetEventTypes.WindowActivate, () => windows.raise(window))
    window.addEventListener(WidgetEventTypes.Close, (native: any) => {
      if (closing.has(window) || events.get(window)?.handlers.close === undefined) return
      new QKeyEvent(native).ignore()
      window.setEventProcessed(true)
      fire(window, "close", {})
    })
  }

  // A `contextMenu` child opens on its parent's right-click.
  const hostContextMenu = (widget: QWidget): void => {
    if (contextMenuHosts.has(widget)) return
    contextMenuHosts.add(widget)
    widget.setContextMenuPolicy(ContextMenuPolicy.CustomContextMenu)
    widget.addEventListener("customContextMenuRequested", (pos: { x: number; y: number }) => {
      if (freed.has(widget)) return
      const menu = Option.getOrUndefined(
        Arr.findFirst(childrenOf(widget), (child) => tags.get(child as object) === "contextMenu")
      )
      if (menu instanceof QMenu && !freed.has(menu)) menu.popup(widget.mapToGlobal(new QPoint(pos.x, pos.y)))
    })
  }

  // -- styles ---------------------------------------------------------------

  const styledOf = (node: QWidget): Styled => {
    let state = styled.get(node)
    if (state === undefined) {
      state = { style: undefined, visible: true, yogaKeys: undefined, styled: false, prefixed: undefined }
      styled.set(node, state)
    }
    return state
  }

  // A stylesheet's `border` or `padding` reaches Yoga as a property Qt sets
  // when it polishes the widget, and nothing unsets it once a later stylesheet
  // drops the declaration. Unset those, and only those: a property the new
  // stylesheet still sets is Qt's to apply at its next polish, which can come
  // after this (a widget not yet shown hasn't been polished).
  const unprefix = (node: QWidget, state: Styled, css: string): void => {
    const prefixed = Style.prefixedProperties(css)
    Style.resetDropped(node, state.prefixed, prefixed)
    state.prefixed = prefixed.size === 0 ? undefined : prefixed
  }

  // Qt holds a push button and a single-line field to the height it prefers
  // (its vertical size policy is Fixed), whatever Yoga gives it, so a styled
  // height, a flex in a column or an absolute top and bottom did nothing. One
  // styled to a height may take it; any other keeps Qt's policy, so a button
  // beside a taller widget in a row doesn't stretch to it.
  const fitHeight = (node: QWidget): void => {
    const across = fixedHeight(node)
    if (across === undefined) return
    const style = styledOf(node).style ?? {}
    const parent = parents.get(node)
    const direction = parent instanceof QWidget ? styledOf(parent).style?.flexDirection : undefined
    const column = direction === undefined || direction === "column" || direction === "column-reverse"
    const tall = style.height !== undefined || style.minHeight !== undefined || style.maxHeight !== undefined ||
      (style.position === "absolute" && style.top !== undefined && style.bottom !== undefined) ||
      (column && (style.flex !== undefined || style.flexGrow !== undefined || style.flexBasis !== undefined)) ||
      (!column && style.alignSelf === "stretch")
    if (tall === tallFields.has(node)) return
    if (tall) tallFields.add(node)
    else tallFields.delete(node)
    node.setSizePolicy(across, tall ? QSizePolicyPolicy.Preferred : QSizePolicyPolicy.Fixed)
  }

  const setInlineStyle = (node: QWidget, css: string, force = false): void => {
    if (node.objectName() === "") node.setObjectName(nextName())
    // NodeGui wraps `setInlineStyle` in `memoize-one`: changing `objectName`
    // while keeping the same `css` would otherwise skip rewriting `#name`.
    if (force) node.setInlineStyle("", false)
    node.setInlineStyle(css)
  }

  const applyYoga = (node: QWidget, yoga: ReadonlyArray<readonly [string, string]>): void => {
    for (const [property, value] of yoga) node.setProperty(property, value)
  }

  // A group box draws its title and frame inside its own rect, where its flex
  // layout would put children: pad them in by the box's insets, on top of the
  // padding the app asked for.
  const insetGroup = (node: QGroupBox, style: Qt.Style | undefined): Qt.Style => {
    node.ensurePolished()
    const inner = node.contentsRect()
    const outer = node.rect()
    const {
      padding,
      paddingBottom,
      paddingHorizontal,
      paddingLeft,
      paddingRight,
      paddingTop,
      paddingVertical,
      ...rest
    } = style ?? {}
    const all = padding ?? 0
    const h = paddingHorizontal ?? all
    const v = paddingVertical ?? all
    return {
      ...rest,
      paddingLeft: inner.left() + (paddingLeft ?? h),
      paddingTop: inner.top() + (paddingTop ?? v),
      paddingRight: outer.width() - inner.left() - inner.width() + (paddingRight ?? h),
      paddingBottom: outer.height() - inner.top() - inner.height() + (paddingBottom ?? v)
    }
  }

  const applyStyle = (node: QWidget, force = false): void => {
    const state = styledOf(node)
    const leaf = holdsOf(node) !== "flex"
    let own = node instanceof QGroupBox ? insetGroup(node, state.style) : state.style
    const inner = content.get(node)
    if (inner !== undefined) {
      // A scrollView's children are laid out by its content widget; a
      // window's style is all its content's.
      const toContent: Record<string, unknown> = {}
      const toNode: Record<string, unknown> = {}
      for (const [key, value] of Style.entries(own ?? {})) {
        ;(node instanceof QMainWindow || contentKeys.has(key) ? toContent : toNode)[key] = value
      }
      own = toNode as Qt.Style
      const innerState = styledOf(inner)
      const compiled = Style.compile(toContent as Qt.Style, innerState.yogaKeys, false)
      innerState.yogaKeys = compiled.yogaKeys
      unprefix(inner, innerState, compiled.css)
      applyYoga(inner, compiled.yoga)
      if (compiled.css !== "" || innerState.styled) {
        innerState.styled = compiled.css !== ""
        setInlineStyle(inner, compiled.css, force)
      }
      layoutOf(node)?.invalidate()
      if (node instanceof QMainWindow) return
    }
    const compiled = Style.compile(own, state.yogaKeys, leaf)
    state.yogaKeys = compiled.yogaKeys
    unprefix(node, state, compiled.css)
    applyYoga(node, compiled.yoga)
    // A hidden widget takes no space in the flex layout.
    node.setProperty("yDisplay", state.visible ? "flex" : "none")
    if (compiled.css !== "" || state.styled) {
      state.styled = compiled.css !== ""
      setInlineStyle(node, compiled.css, force)
    }
    if (leaf) node.setContentsMargins(...compiled.margins)
    fitHeight(node)
    // A field's flex grows it down only in a column.
    if (!leaf) { for (const child of children.get(node) ?? []) if (child instanceof QWidget) fitHeight(child) }
    // Yoga changes don't reach Qt's layout on their own.
    if (!leaf) layoutOf(node)?.invalidate()
    const parent = parents.get(node)
    if (parent instanceof QWidget) layoutOf(parent)?.invalidate()
    node.updateGeometry()
  }

  // -- hidden subtrees -------------------------------------------------------
  //
  // Yoga lays out the whole tree at once, but each FlexLayout applies what it
  // computed to its own children only, and Qt runs a widget's layout only when
  // something invalidates it or the widget resizes. Under a `display: none`
  // ancestor Yoga gives every node a zero size: a layout that runs there, as
  // one does after a change, sets its children to zero. When the ancestor is
  // shown, the widgets in between come back at the size they had, so nothing
  // runs their layouts again and their children stay at zero: a panel comes
  // back blank. So a change under a hidden widget marks it, and showing a
  // marked widget runs the layouts below it again.

  /** Marks the hidden widgets at and above `node`: a change there lays out under them. */
  const touched = (node: HostNode | undefined): void => {
    if (hidden.size === 0) return
    for (let at = node; at !== undefined; at = parents.get(at)) {
      if (at instanceof QWidget && hidden.has(at)) stale.add(at)
    }
  }

  /** Runs the flex layouts at and below `node` again, except under widgets still hidden. */
  const relayout = (node: QWidget): void => {
    stale.delete(node)
    const layout = layoutOf(node)
    // `update` marks the layout for another pass without measuring its
    // children again, and `activate` runs that pass now.
    layout?.update()
    layout?.activate()
    for (const child of children.get(node) ?? []) {
      if (child instanceof QWidget && kindOf(child)?.overlay !== true && !hidden.has(child)) relayout(child)
    }
  }

  // -- structure ------------------------------------------------------------

  const nextWidget = (list: ReadonlyArray<HostNode>, from: number): QWidget | undefined => {
    for (let i = from; i < list.length; i++) {
      const node = list[i]
      if (node instanceof QWidget && kindOf(node)?.overlay !== true) return node
    }
    return undefined
  }

  /** A `tab`'s index among its `tabs`' pages. */
  const pageIndex = (tabs: QTabWidget, page: QWidget): number => tabs.indexOf(page)

  const detach = (node: HostNode): void => {
    const parent = parents.get(node)
    if (parent === undefined) return
    const list = childrenOf(parent)
    const index = list.indexOf(node)
    if (index >= 0) list.splice(index, 1)
    parents.delete(node)
    if (node instanceof TextSlot) {
      syncText(parent)
      return
    }
    if (!isObj(node)) return
    if (kindOf(node)?.overlay === true) {
      // Shown, hidden or attached again at commit.
      return
    }
    switch (holdsOf(parent)) {
      case "flex":
        if (node instanceof QWidget && parent instanceof QWidget) {
          layoutOf(parent)?.removeWidget(node)
          // Removing from a layout leaves the widget a visible child of `parent`.
          node.hide()
          // Unparent too: on a move, FlexLayout::insertChildBefore calls
          // QLayout::addWidget, whose addChildWidget takes a widget that's
          // already a child of the layout's widget straight back out.
          node.setParent(null as never)
        }
        return
      case "tabs":
        if (parent instanceof QTabWidget && node instanceof QWidget) {
          // NodeGui's removeTab looks the page up after removing it.
          suppress(() =>
            (parent.native as unknown as { removeTab(index: number): void }).removeTab(pageIndex(parent, node))
          )
          node.setFlexNodeSizeControlled(false)
          node.hide()
          node.setParent(null as never)
          revert(parent)
        }
        return
      case "menu":
      case "tray":
        dirtyMenus.add(parent)
        return
    }
  }

  const place = (parent: Obj, node: Obj, index: number, list: ReadonlyArray<HostNode>): void => {
    const holds = holdsOf(parent)
    const misplaced = () =>
      new Error(`<${tags.get(parent) ?? "root"}> can't hold <${tags.get(node) ?? node.constructor.name}>`)
    const entry = node instanceof QAction || node instanceof QMenu
    switch (holds) {
      case "flex": {
        if (!(node instanceof QWidget) || !(parent instanceof QWidget) || entry) throw misplaced()
        const layout = layoutOf(parent)!
        const before = index < 0 ? undefined : nextWidget(list, index + 1)
        if (before === undefined) layout.addWidget(node)
        else layout.insertChildBefore(node, before)
        fitHeight(node)
        if (styledOf(node).visible) node.show()
        return
      }
      case "tabs": {
        if (!(parent instanceof QTabWidget) || tags.get(node) !== "tab") throw misplaced()
        let at = 0
        for (const sibling of list) {
          if (sibling === node) break
          if (tags.get(sibling as object) === "tab") at++
        }
        // NodeGui's insertTab drops a label given alone, and skips what its
        // addTab does: let the tab widget size the page's flex layout.
        suppress(() => parent.insertTab(at, node as QWidget, new QIcon(), tabTitles.get(node) ?? ""))
        ;(node as QWidget).setFlexNodeSizeControlled(true)
        revert(parent)
        return
      }
      case "menu":
      case "tray":
        if (!entry) throw misplaced()
        dirtyMenus.add(parent)
        return
      default:
        throw misplaced()
    }
  }

  // A menu's entries, in the order its children are now.
  const rebuildMenu = (menu: Obj): void => {
    const list = childrenOf(menu)
    if (menu instanceof QSystemTrayIcon) {
      const first = Option.getOrUndefined(Arr.findFirst(list, (child) => child instanceof QMenu))
      if (first instanceof QMenu) menu.setContextMenu(first)
      return
    }
    if (!(menu instanceof QMenu || menu instanceof QMenuBar)) return
    for (const action of menuEntries.get(menu) ?? []) menu.removeAction(action)
    const entries: Array<QAction> = []
    for (const child of list) {
      // A submenu goes in as its menu action (NodeGui has no
      // QMenu::addMenu(QMenu*)), which opens it and shows its title.
      const action = child instanceof QMenu ? child.menuAction() : child instanceof QAction ? child : undefined
      if (action === undefined) continue
      menu.addAction(action)
      entries.push(action)
    }
    menuEntries.set(menu, entries)
  }

  // Shows or attaches windows, menu bars and tray icons by whether they're
  // in the mounted tree.
  const settleOverlay = (node: Obj): void => {
    const attached = isAttached(node)
    if (node instanceof QMenuBar) {
      const window = attached ? windowOf(node) : undefined
      if (window !== undefined) {
        if (menuBars.get(window) !== node) {
          menuBars.set(window, node)
          menuBarOwner.set(node, window)
          window.setMenuBar(node)
        }
      } else {
        const previous = menuBarOwner.get(node)
        if (previous !== undefined) {
          menuBarOwner.delete(node)
          if (menuBars.get(previous) === node) menuBars.delete(previous)
        }
        node.hide()
      }
      return
    }
    if (shown.has(node) === attached) return
    if (attached) shown.add(node)
    else shown.delete(node)
    if (node instanceof QMainWindow || node instanceof QSystemTrayIcon) {
      if (attached) node.show()
      else node.hide()
    }
    if (node instanceof QMainWindow) {
      if (attached) windows.raise(node)
      else windows.drop(node)
    }
  }

  // A scroll view's content is as wide as its viewport (its rows stretch
  // across) and as tall as its flex layout wants: QScrollArea sizes content
  // from the layout's minimum, which FlexLayout leaves at 0, and FlexLayout
  // lays the content out at its natural width unless told the viewport's.
  // Laid out again now, not on Qt's next pass: when the viewport resizes (a
  // panel beside it comes or goes), waiting let Qt paint the content at the old
  // width first. With the NodeGui patch's synchronous FlexLayout this finishes
  // here; on stock NodeGui it starts FlexLayout's timer, as before.
  const fitScroll = (area: QScrollArea): void => {
    const inner = content.get(area)!
    inner.setProperty("yWidth", String(area.viewport().width()))
    inner.setMinimumSize(0, inner.sizeHint().height())
    const layout = layoutOf(area)
    layout?.invalidate()
    layout?.activate()
  }

  const dispose = (node: Obj): void => {
    if (options?.dispose === undefined) node.deleteLater()
    else options.dispose(node)
  }

  // Drops what the host holds on a subtree Qt is about to delete. Its widgets
  // live a little longer (see `free`) and can still get events, a focus-out or
  // a mouse release: with their handlers gone, those reach no component.
  const forget = (node: HostNode, root: boolean): void => {
    if (focused === node) focused = undefined
    events.delete(node)
    if (node instanceof QScrollArea) scrollAreas.delete(node)
    if (isObj(node)) {
      if (freed.has(node)) return
      freed.add(node)
      pendingRevert.delete(node)
      if (node instanceof QWidget) {
        pendingFocus.delete(node)
        hidden.delete(node)
        stale.delete(node)
        reshown.delete(node)
        releaseFlexLayout(contentOf(node))
      }
      if (node instanceof QMenuBar || node instanceof QMenu) {
        if (isAlive(node)) {
          for (const action of menuEntries.get(node) ?? []) {
            if (isAlive(action)) node.removeAction(action)
          }
        }
        menuEntries.delete(node)
      }
      if (node instanceof QMenuBar) {
        const owner = menuBarOwner.get(node)
        if (owner !== undefined) {
          menuBarOwner.delete(node)
          if (menuBars.get(owner) === node) menuBars.delete(owner)
        }
        if (isAlive(node)) node.hide()
      }
      if (node instanceof QMainWindow) {
        windows.drop(node)
        closing.add(node)
        if (isAlive(node)) node.close()
      }
      if (node instanceof QSystemTrayIcon && isAlive(node)) node.hide()
      overlays.delete(node)
      dirtyMenus.delete(node)
      options?.onFree?.(node)
      for (const child of children.get(node) ?? []) forget(child, false)
      // Overlays (`window`, `menuBar`, `contextMenu`, `tray`) and menu entries
      // (`menu`, `action`, `separator`) aren't Qt children of their host
      // parent, so Qt won't delete them with `root`: dispose them explicitly.
      if (!root && (kindOf(node)?.overlay === true || node instanceof QMenu || node instanceof QAction)) {
        dispose(node)
      }
    }
  }

  // A removed node is forgotten and taken off the screen now, and deleted
  // with `QObject::deleteLater`, once control is back in Qt's event loop. A
  // handler's update is rendered before Qt has finished delivering the
  // handler's event, so deleting now deletes the widget Qt is still delivering
  // to (a clicked button its click removes), and Qt crashes when the handler
  // returns. `deleteLater` also waits out a nested event loop.
  //
  // Where Qt's event loop never runs (offscreen, with events pumped by hand,
  // as tests do), the deletion never happens: such a harness deletes the node
  // itself, through `dispose`.
  const free = (node: Obj): void => {
    forget(node, true)
    dispose(node)
  }

  return {
    createElement(tag, props) {
      const kind = kinds[tag]
      if (kind === undefined) throw new Error(`Unknown Qt tag: <${tag}>`)
      const node = kind.create(props, ctx) as Obj
      tags.set(node, tag)
      kind.wire?.(node, ctx)
      if (kind.focusable === true && node instanceof QWidget) wireFocus(node)
      if (node instanceof QMainWindow) wireWindow(node)
      if (node instanceof QScrollArea) {
        scrollAreas.add(node)
        // Content is fitted to the viewport's width: no sideways scrolling.
        node.setHorizontalScrollBarPolicy(ScrollBarPolicy.ScrollBarAlwaysOff)
        // After the area's own handling, which resizes its viewport.
        node.addEventListener(WidgetEventTypes.Resize, () => {
          if (scrollAreas.has(node)) fitScroll(node)
        }, { afterDefault: true })
      }
      if (node instanceof QGroupBox) applyStyle(node)
      if (kind.overlay === true) overlays.add(node)
      options?.onCreate?.(node, tag)
      return node
    },

    createText(text) {
      return new TextSlot(text)
    },

    setText(node, text) {
      if (!(node instanceof TextSlot)) return
      touched(node)
      node.text = text
      const parent = parents.get(node)
      if (isObj(parent)) syncText(parent)
    },

    // Attributes become Qt dynamic properties, so stylesheets can select on
    // them (`QPushButton[variant="primary"]`). `id` is the objectName (`#id`).
    setAttr(node, name, value) {
      if (!(node instanceof QWidget)) return
      touched(node)
      if (name === "id") {
        if (value !== undefined) Style.assertValidId(value)
        // A styled widget keeps a name for its style to select on.
        node.setObjectName(value ?? (styled.has(node) ? nextName() : ""))
        // NodeGui's inline styles select on the objectName, so rebuild them.
        if (styled.has(node)) applyStyle(node, true)
        return
      }
      node.setProperty(name, value ?? "")
      // Stylesheets don't re-match on property changes without a repolish.
      node.repolish()
    },

    setProp(node, name, value) {
      if (!isObj(node)) return
      // Fresh arrays and records each render: skip structurally equal ones.
      if (typeof value === "object" && value !== null) {
        let last = lastProp.get(node)
        if (last === undefined) lastProp.set(node, last = new Map())
        if (Equal.equals(last.get(name), value)) return
        last.set(name, value)
      } else {
        lastProp.get(node)?.delete(name)
      }
      if (name === "visible" && node instanceof QWidget) {
        if (value === false) {
          // Qt doesn't run a hidden widget's own layout, so hiding marks only
          // the hidden widgets above it.
          hidden.add(node)
          touched(parents.get(node))
        } else {
          if (hidden.delete(node) && stale.has(node)) reshown.add(node)
          touched(node)
        }
      } else touched(node)
      const kind = kindOf(node)
      if (valueProps.has(name) && kind?.value !== undefined) {
        if (value === undefined) wanted.delete(node)
        else {
          const coerced = kind.value.coerce(value)
          wanted.set(node, coerced)
          write(node, coerced)
        }
        return
      }
      const own = kind?.props?.[name]
      if (own !== undefined) {
        own(node, value, ctx)
        // A group's title changes its insets.
        if (node instanceof QGroupBox && name === "title") applyStyle(node)
        return
      }
      if (name === "title" && tags.get(node) === "tab") {
        tabTitles.set(node, text(value))
        const parent = parents.get(node)
        if (parent instanceof QTabWidget) parent.setTabText(pageIndex(parent, node as QWidget), text(value))
        return
      }
      if (node instanceof QWidget) {
        switch (name) {
          case "style":
            styledOf(node).style = value as Qt.Style | undefined
            applyStyle(node)
            return
          case "visible":
            styledOf(node).visible = value !== false
            applyStyle(node)
            if (kind?.overlay !== true) node.setVisible(value !== false && parents.get(node) instanceof QWidget)
            return
          case "focused":
            pendingFocus.set(node, Boolean(value))
            return
        }
      }
      // Anything else maps onto the node's Qt setter: `enabled` ->
      // `setEnabled`, `placeholderText` -> `setPlaceholderText`.
      const setter = (node as unknown as Record<string, unknown>)[setterOf(name)]
      if (typeof setter !== "function") {
        throw new Error(`Qt ${node.constructor.name} has no ${setterOf(name)} for prop "${name}"`)
      }
      if (value !== undefined) setter.call(node, value)
      else if (name in setterDefaults) setter.call(node, setterDefaults[name])
    },

    insertBefore(parent, node, ref) {
      if (parent instanceof TextSlot) throw new Error("A text node can't hold children")
      touched(parent)
      touched(parents.get(node))
      if (parent instanceof QWidget) thaw(parent)
      detach(node)
      const list = childrenOf(parent)
      const index = ref === undefined ? -1 : list.indexOf(ref)
      if (index < 0) list.push(node)
      else list.splice(index, 0, node)
      parents.set(node, parent)
      if (node instanceof TextSlot) {
        syncText(parent)
        return
      }
      const kind = kindOf(node)
      if (kind?.overlay === true) {
        // Not laid out in `parent`: settled at commit. A context menu belongs
        // to its parent's right-click.
        if (tags.get(node) === "contextMenu") {
          if (!(parent instanceof QWidget)) throw new Error("<contextMenu> goes in a widget")
          hostContextMenu(parent)
        }
        return
      }
      place(parent, node, index, list)
    },

    remove(node) {
      touched(parents.get(node))
      detach(node)
      if (isObj(node)) removed.add(node)
    },

    // Every child of `parent` at once, as when a list empties: one pass
    // instead of a search through the child list for each.
    removeChildren(parent, nodes) {
      if (!(parent instanceof QWidget) || holdsOf(parent) !== "flex") {
        for (const node of nodes) this.remove(node)
        return
      }
      touched(parent)
      const list = childrenOf(parent)
      const gone = new Set(nodes)
      const layout = layoutOf(parent)
      for (const node of nodes) {
        parents.delete(node)
        if (!isObj(node)) continue
        removed.add(node)
        if (!(node instanceof QWidget) || kindOf(node)?.overlay === true) continue
        layout?.removeWidget(node)
        node.hide()
        node.setParent(null as never)
      }
      children.set(parent, list.length === nodes.length ? [] : Arr.filter(list, (node) => !gone.has(node)))
      syncText(parent)
    },

    // A mount is closing, such as its window: hold the last frame while its
    // widgets come down one by one, rather than painting each step.
    unmounting(container) {
      if (!(container instanceof QWidget) || frozen.has(container)) return
      frozen.add(container)
      container.setUpdatesEnabled(false)
      // Usually the window closes next. If it stays, paint again once the
      // teardown is done, or when something mounts into it.
      // oxlint-disable-next-line effecttsgo/global-timers -- a synchronous host hook, outside any fiber: thaw once the teardown is done
      const timer = setTimeout(() => thaw(container), 0)
      timer.unref()
    },

    parentOf(node) {
      return parents.get(node)
    },

    nextOf(node) {
      const parent = parents.get(node)
      if (parent === undefined) return undefined
      const list = childrenOf(parent)
      return list[list.indexOf(node) + 1]
    },

    setEvents(node, handlers, dispatch, options) {
      if (Rec.isEmptyRecord(handlers)) events.delete(node)
      else events.set(node, { handlers, dispatch, options })
      if (handlers.keydown !== undefined) keyListening = true
      if (node instanceof QWidget) {
        const has = (at: QWidget, event: string) => events.get(at)?.handlers[event] !== undefined
        for (const name in handlers) {
          if (Pointer.pointerEvents.has(name)) {
            Pointer.wire(node, name, (at, event, payload) => fire(at, event, payload), has)
          }
        }
        Pointer.syncDrops(node, has)
      }
    },

    visible(node) {
      if (!isAttached(node)) return false
      for (let at: HostNode | undefined = node; at !== undefined; at = parents.get(at)) {
        if (at instanceof QWidget && hidden.has(at)) return false
        const parent = parents.get(at)
        if (parent instanceof QTabWidget && at instanceof QWidget && tags.get(at) === "tab") {
          if (parent.currentIndex() !== pageIndex(parent, at)) return false
        }
      }
      return true
    },

    elements: [Qt.name],
    // Hot reload: a dev runtime (`QtHot`) swaps a mounted component's code in
    // place through the hook `Renderer.mount` registers. No-op in production.
    hot: true,
    controlled: new Set([...valueProps, "focused"]),
    runsMounts: true,

    commit() {
      // Menus first, while every entry they drop is still alive.
      for (const menu of dirtyMenus) rebuildMenu(menu)
      dirtyMenus.clear()
      for (const overlay of overlays) settleOverlay(overlay)
      // A node removed in this flush and not placed again is gone for good:
      // free it.
      for (const node of removed) {
        if (!parents.has(node)) free(node)
      }
      removed.clear()
      for (const [node, focus] of pendingFocus) {
        if (!isAttached(node)) continue
        if (focus && !node.hasFocus()) node.setFocus()
        else if (!focus && node.hasFocus()) node.clearFocus()
      }
      pendingFocus.clear()
      // After every change in the flush, and once from the top when a widget
      // is shown with its ancestor.
      for (const node of reshown) {
        if (freed.has(node) || hidden.has(node)) continue
        let under = false
        for (let at = parents.get(node); at !== undefined && !under; at = parents.get(at)) {
          under = at instanceof QWidget && reshown.has(at)
        }
        if (!under) relayout(node)
      }
      reshown.clear()
      for (const area of scrollAreas) fitScroll(area)
    },

    head(head) {
      const title = (head as { readonly title?: string | undefined } | undefined)?.title
      if (title !== undefined && title !== lastTitle) {
        lastTitle = title
        options?.onTitle?.(title)
      }
    }
  }
}

const traced = (host: Renderer.Host<HostNode>): Renderer.Host<HostNode> => {
  const describe = (node: unknown): string =>
    node === undefined
      ? "-"
      : node instanceof TextSlot
      ? `TextSlot(${node.text.length})`
      : `<${(node as object).constructor.name}>`
  const out = { ...host }
  for (const name of ["insertBefore", "remove"] as const) {
    const original = host[name] as (...args: Array<unknown>) => void
    ;(out as any)[name] = (...args: Array<unknown>) => {
      // oxlint-disable-next-line effecttsgo/global-console -- a synchronous trace of host calls, to stderr, outside any fiber
      console.error(`[qt] ${name}(${Arr.join(Arr.map(args, (arg) => describe(arg)), ", ")})`)
      return original(...args)
    }
  }
  return out
}

// ---------------------------------------------------------------------------
// Window: Qt.Host and GlobalEvents
// ---------------------------------------------------------------------------

/**
 * Options for the window {@link run}, {@link layer} and {@link openWindow}
 * open.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface WindowOptions {
  /** The window's title, until the mount's `Head.title` sets one. */
  readonly title?: string | undefined
  /**
   * The window's initial width in pixels.
   *
   * @default 480
   */
  readonly width?: number | undefined
  /**
   * The window's initial height in pixels.
   *
   * @default 320
   */
  readonly height?: number | undefined
}

/**
 * Options accepted by {@link layer}: the window's dimensions and title, plus
 * optional application-wide stylesheet and open callback.
 *
 * @stability experimental
 * @category models
 * @since 0.2.0
 */
export interface LayerOptions extends WindowOptions {
  /** An application-wide Qt stylesheet, set on the `QApplication` rather than the window. */
  readonly applicationStyleSheet?: string | undefined
  /** Called once the window is shown, such as to drive it from a script. */
  readonly onOpen?: ((window: QMainWindow) => void) | undefined
}

/**
 * An open window, with the widget its tree mounts into.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface Window {
  /** The Qt window. */
  readonly window: QMainWindow
  /** The window's central widget, the container to mount a tree into. */
  readonly root: QWidget
  /** Completes when the window closed or `QtCommand.quit()` ran. */
  readonly closed: Deferred.Deferred<void>
}

type Listener = (payload: any, preventDefault: () => void) => void

const mapRect = (node: QWidget, root: QWidget): Qt.Rect => {
  const { QPoint } = nodegui()
  const origin = node.mapTo(root, new QPoint(0, 0))
  const size = node.size()
  return { x: origin.x(), y: origin.y(), width: size.width(), height: size.height() }
}

const clipboardMode = (mode: Qt.ClipboardMode): QClipboardMode => {
  const { QClipboardMode } = nodegui()
  return mode === "selection" ? QClipboardMode.Selection : QClipboardMode.Clipboard
}

// Windows closing because the app quit: their close isn't offered for veto.
const quitting = new WeakSet<QMainWindow>()

/**
 * Opens a window, not yet shown, for the life of the Scope.
 *
 * **Details**
 *
 * {@link makeWindowServices} completes its `closed` when the user closes the
 * window, unless a `QtSubscription.onCloseRequested` refuses, or when
 * `QtCommand.quit()` runs. Closing the Scope closes the window without offering
 * the close for veto, and deletes it once Qt's event loop is back in control.
 *
 * **Gotchas**
 *
 * The window isn't shown: call `window.show()` once its tree is mounted.
 *
 * @see {@link makeWindowServices} for the services that drive the window.
 * @stability experimental
 * @category constructors
 * @since 0.1.0
 */
export const openWindow = (options?: WindowOptions): Effect.Effect<Window, never, Scope.Scope> =>
  Effect.acquireRelease(
    Effect.gen(function*() {
      const { QMainWindow, QWidget } = yield* loadNodeGui
      const closed = yield* Deferred.make<void>()
      const window = new QMainWindow()
      windowStacks.set(window, makeWindowStack())
      if (options?.title !== undefined) window.setWindowTitle(options.title)
      window.resize(options?.width ?? 480, options?.height ?? 320)
      const root = attachFlexLayout(new QWidget())
      root.setObjectName("root")
      window.setCentralWidget(root)
      return { window, root, closed }
    }),
    ({ root, window }) =>
      Effect.sync(() => {
        windowStacks.get(window)?.drop(window)
        windowStacks.delete(window)
        quitting.add(window)
        releaseFlexLayout(root)
        window.close()
        // Its close may be what ended the scope, and Qt is still delivering
        // it: delete once Qt's event loop is back in control.
        window.deleteLater()
      })
  )

/**
 * Options accepted by {@link makeWindowServices}.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface WindowServicesOptions {
  /** Hears each dialog a Command opens, such as for a test to answer it. */
  readonly onDialog?: ((dialog: QDialog) => void) | undefined
}

/**
 * Attaches window listeners for the life of the Scope and returns the
 * `Qt.Host` and `QtSubscription.GlobalEvents` services for an open window.
 *
 * **Details**
 *
 * It listens to the window's close, key, resize and activation events for
 * `QtSubscription`, completes the window's `closed` when it closes or
 * `QtCommand.quit()` runs, opens dialogs over the window the user is in, and
 * removes its listeners when the Scope closes. `GlobalEvents` is a Reference,
 * so it doesn't show in the type.
 *
 * @see {@link openWindow} for the window it serves.
 * @stability experimental
 * @category constructors
 * @since 0.2.0
 */
export const makeWindowServices = (
  { closed, root, window }: Window,
  options?: WindowServicesOptions
): Effect.Effect<Context.Context<Qt.Host>, never, Scope.Scope> =>
  Effect.acquireRelease(
    Effect.gen(function*() {
      const { QApplication, QKeyEvent, QKeySequence, QShortcut, ShortcutContext, WidgetEventTypes } = yield* loadNodeGui
      const windows = stackFor(window)
      const listeners = new Map<string, Set<Listener>>()
      const done = () => Deferred.doneUnsafe(closed, Exit.void)

      // Offers an event to its listeners; true when one prevented it.
      const offer = (event: keyof QtSubscription.WindowEvents, payload: object): boolean => {
        let prevented = false
        const preventDefault = () => {
          prevented = true
        }
        const set = listeners.get(event)
        if (set === undefined) return false
        // A copy: a listener may remove itself or a later listener.
        for (const listener of Arr.fromIterable(set)) {
          if (!set.has(listener)) continue
          listener({ ...payload, defaultPrevented: prevented }, preventDefault)
        }
        return prevented
      }

      const onClose = (native: any) => {
        if (!quitting.has(window) && offer("close", {})) {
          // Refused: QWidget::closeEvent would accept it again, so skip it.
          new QKeyEvent(native).ignore()
          window.setEventProcessed(true)
          return
        }
        done()
      }
      const onKeyPress = (native: any) => {
        if ((listeners.get("keypress")?.size ?? 0) === 0) return
        const key = new QKeyEvent(native)
        const active = window.focusWidget() as QWidget | null | undefined
        const payload = QtKeyboard.payload(
          key.key(),
          key.modifiers(),
          key.text(),
          key.isAutoRepeat(),
          isEditable(active ?? undefined)
        )
        if (offer("keypress", payload)) {
          key.accept()
          window.setEventProcessed(true)
        }
      }
      const onResize = () => {
        const size = window.size()
        offer("resize", { width: size.width(), height: size.height() })
      }
      const onActivate = () => {
        windows.raise(window)
        offer("activation", { active: true })
      }
      const onDeactivate = () => {
        offer("activation", { active: false })
      }

      window.addEventListener(WidgetEventTypes.Close, onClose)
      window.addEventListener(WidgetEventTypes.KeyPress, onKeyPress)
      window.addEventListener(WidgetEventTypes.Resize, onResize)
      window.addEventListener(WidgetEventTypes.WindowActivate, onActivate)
      window.addEventListener(WidgetEventTypes.WindowDeactivate, onDeactivate)

      const events: QtSubscription.GlobalEvents = {
        listen: (event, listener) => {
          let set = listeners.get(event)
          if (set === undefined) listeners.set(event, set = new Set())
          set.add(listener)
          return () => {
            set.delete(listener)
          }
        },
        shortcut: (keys, listener) => {
          const shortcut = new QShortcut(window)
          shortcut.setKey(new QKeySequence(keys))
          shortcut.setContext(ShortcutContext.WindowShortcut)
          shortcut.addEventListener("activated", listener)
          return () => {
            if (!isAlive(shortcut)) return
            shortcut.setEnabled(false)
            shortcut.deleteLater()
          }
        }
      }

      const context = Context.make(Qt.Host, {
        focus: (node) => node.setFocus(),
        blur: (node) => node.clearFocus(),
        measure: (node) => mapRect(node, root),
        scrollTo: (node, position) => {
          if (typeof position === "number") node.verticalScrollBar().setValue(position)
          else {
            node.horizontalScrollBar().setValue(position.x)
            node.verticalScrollBar().setValue(position.y)
          }
        },
        scrollBy: (node, delta) => {
          const v = node.verticalScrollBar()
          if (typeof delta === "number") v.setValue(v.value() + delta)
          else {
            const h = node.horizontalScrollBar()
            h.setValue(h.value() + delta.x)
            v.setValue(v.value() + delta.y)
          }
        },
        readClipboard: (mode) => QApplication.clipboard()?.text(clipboardMode(mode)) ?? "",
        writeClipboard: (text, mode) => QApplication.clipboard()?.setText(text, clipboardMode(mode)),
        // Over the window the user is in: a `window` element's, else the main one.
        fileDialog: (dialog, signal) => Dialogs.fileDialog(windows.top(window), dialog, signal, options?.onDialog),
        messageBox: (box, signal) => Dialogs.messageBox(windows.top(window), box, signal, options?.onDialog),
        quit: done
      }).pipe(Context.add(QtSubscription.GlobalEvents, events))

      return { context, onClose, onKeyPress, onResize, onActivate, onDeactivate }
    }),
    ({ onActivate, onClose, onDeactivate, onKeyPress, onResize }) =>
      Effect.sync(() => {
        if (!isAlive(window)) return
        const { WidgetEventTypes } = nodegui()
        window.removeEventListener(WidgetEventTypes.Close, onClose)
        window.removeEventListener(WidgetEventTypes.KeyPress, onKeyPress)
        window.removeEventListener(WidgetEventTypes.Resize, onResize)
        window.removeEventListener(WidgetEventTypes.WindowActivate, onActivate)
        window.removeEventListener(WidgetEventTypes.WindowDeactivate, onDeactivate)
      })
  ).pipe(Effect.map(({ context }) => context))

/**
 * Service holding the main window {@link layer} opened, to mount into with
 * `Renderer.mount(…, root)`.
 *
 * @stability experimental
 * @category services
 * @since 0.2.0
 */
export class MainWindow extends Context.Service<MainWindow, Window>()("@jpowersdev/effect-ui-qt/QtHost/MainWindow") {}

/**
 * Layer that opens and shows a window for its lifetime, providing
 * `Renderer.Renderer`, `Qt.Host`, `QtSubscription.GlobalEvents` and
 * {@link MainWindow} for it.
 *
 * **When to use**
 *
 * Use when the app mounts its root itself rather than through {@link run}, such
 * as to keep the `Renderer.Root` it returns.
 *
 * **Gotchas**
 *
 * - The window is shown before anything mounts, so it can appear empty at
 *   first.
 * - `applicationStyleSheet` is set on the whole `QApplication` and stays after
 *   the window closes.
 * - Releasing the Layer closes the window but, unlike {@link run}, doesn't
 *   quit the Qt application.
 *
 * **Example** (Mounting into the window yourself)
 *
 * ```ts
 * import { Deferred, Effect } from "effect"
 * import { Renderer } from "effect/ui"
 * import { QtHost } from "@jpowersdev/effect-ui-qt"
 * import { Counter } from "./Counter.ts"
 *
 * Effect.gen(function*() {
 *   const { closed, root } = yield* QtHost.MainWindow
 *   yield* Renderer.mount(Counter, {}, root)
 *   yield* Deferred.await(closed)
 * }).pipe(
 *   Effect.scoped,
 *   Effect.provide(QtHost.layer({ title: "Counter", width: 320, height: 140 })),
 *   Effect.runFork
 * )
 * ```
 *
 * @see {@link run} to open the window, mount and wait in one call.
 * @stability experimental
 * @category layers
 * @since 0.1.0
 */
export const layer = (
  options?: LayerOptions
): Layer.Layer<Renderer.Renderer | Qt.Host | MainWindow> =>
  Layer.effectContext(
    Effect.gen(function*() {
      const { QApplication } = yield* loadNodeGui
      const win = yield* openWindow(options)
      if (options?.applicationStyleSheet !== undefined) {
        yield* Effect.sync(() => QApplication.instance().setStyleSheet(options.applicationStyleSheet!))
      }
      const services = yield* makeWindowServices(win)
      const host = makeHost({ window: win.window, onTitle: (title) => win.window.setWindowTitle(title) })
      yield* Effect.sync(() => {
        win.window.show()
        options?.onOpen?.(win.window)
      })
      return services.pipe(
        Context.add(Renderer.Renderer, { host }),
        Context.add(MainWindow, win)
      )
    })
  )

// ---------------------------------------------------------------------------
// Mounting
// ---------------------------------------------------------------------------

/**
 * Options accepted by {@link run}.
 *
 * @stability experimental
 * @category models
 * @since 0.2.0
 */
export interface RunOptions<V extends View.Elements, RF = never, Events = unknown> {
  /** Receives the root's events in emission order, as for `Renderer.mount`. */
  readonly onEmit?: ((event: Events) => void) | undefined
  /** Draws the root's view when it fails, as for `Renderer.mount`. */
  readonly fallback?:
    | ((failure: AsyncResult.Failure<never, unknown>, h: View.WithTags<never, {}, V>) => View.Content<never, RF>)
    | undefined
  /** The window to open. */
  readonly window?: WindowOptions | undefined
  /** An application-wide Qt stylesheet, set on the `QApplication` rather than the window. */
  readonly applicationStyleSheet?: string | undefined
  /** Called once the window is shown, such as to drive it from a script. */
  readonly onOpen?: ((window: QMainWindow) => void) | undefined
}

/**
 * Passes when a root component renders Qt elements or is host-neutral, and
 * otherwise names the host its vocabulary requires.
 *
 * @stability experimental
 * @category utility types
 * @since 0.1.0
 */
export type QtRoot<V> = [Renderer.HostOf<V>] extends [Qt.Host] ? unknown
  : { readonly "QtHost.run shows Qt elements. This root's vocabulary needs": Renderer.HostOf<V> }

/**
 * Runs a Qt application: opens a window, mounts `component` into it and runs
 * until the window closes or `QtCommand.quit()` runs, then closes the Scope and
 * quits Qt.
 *
 * **Details**
 *
 * The window is shown once the first render is in, so it never opens empty.
 * The root's requirements other than `Qt.Host` are left to provide, such as
 * `QtHot.layer` in development.
 *
 * **Gotchas**
 *
 * - Start the app with `qode`, not `node`: qode runs Qt's event loop.
 * - `applicationStyleSheet` is set on the whole `QApplication` and stays after
 *   the window closes.
 *
 * **Example** (Running a counter)
 *
 * ```ts
 * import { Effect, Schema } from "effect"
 * import { UiSchema } from "effect/ui"
 * import { Qt, QtCommand, QtHost, QtSubscription } from "@jpowersdev/effect-ui-qt"
 *
 * const Msg = UiSchema.TaggedEnum({ Incremented: {}, Quit: {} })
 *
 * const Counter = Qt.component({ name: "Counter", model: Schema.Finite, message: Msg }).make({
 *   init: () => 0,
 *   update: {
 *     Incremented: ($) => $.model + 1,
 *     Quit: ($) => $.run(QtCommand.quit())
 *   },
 *   subscriptions: () => [QtSubscription.shortcuts([{ keys: "Ctrl+Q", message: Msg.Quit() }])],
 *   view: (h, count) => h.button.on("clicked", Msg.Incremented()).children(`Clicked ${count} times`)
 * })
 *
 * QtHost.run(Counter, {}, { window: { title: "Counter", width: 320, height: 140 } }).pipe(Effect.runFork)
 * ```
 *
 * @see {@link layer} to mount into the window yourself.
 * @stability experimental
 * @category running
 * @since 0.1.0
 */
export const run = <Name extends string, Props, Model, Msg, Events, R, V extends View.Elements, RF = never, RP = never>(
  component: Component.Members<Name, Props, Model, Msg, Events, R, V, any> & QtRoot<V>,
  props: Component.PropsInput<Props, never, RP>,
  options?: RunOptions<V, RF, Events>
): Effect.Effect<void, never, Exclude<R | RF | RP, Qt.Host>> =>
  Effect.scoped(
    Effect.gen(function*() {
      const { QApplication } = yield* loadNodeGui
      const win = yield* openWindow(options?.window)
      if (options?.applicationStyleSheet !== undefined) {
        yield* Effect.sync(() => QApplication.instance().setStyleSheet(options.applicationStyleSheet!))
      }
      const host = makeHost({ window: win.window, onTitle: (title) => win.window.setWindowTitle(title) })
      const services = yield* makeWindowServices(win)
      yield* Effect.provideContext(
        Renderer.mount(component as any, props as any, win.root, {
          onEmit: options?.onEmit,
          fallback: options?.fallback as any
        }),
        services.pipe(Context.add(Renderer.Renderer, { host }))
      )
      // Shown once the first render is in, so the window never opens empty.
      yield* Effect.sync(() => {
        win.window.show()
        options?.onOpen?.(win.window)
      })
      yield* Deferred.await(win.closed)
    })
  ).pipe(Effect.ensuring(Effect.sync(() => {
    if (isLoaded()) nodegui().QApplication.instance().quit()
  }))) as any
