/**
 * Pointer and drop events, wired on an element when it first has a handler
 * for one.
 *
 * Qt sends a mouse event to the widget under the pointer and, if that widget
 * ignores it (a label does, a button doesn't), on to its parents. Listening
 * after Qt's own handling and accepting there makes an event reach the
 * innermost element with a handler and stop.
 */
import type { QDropEvent, QWidget, WidgetEventTypes } from "@nodegui/nodegui"
import * as Arr from "effect/Array"
import type * as Qt from "../Qt.ts"
import * as QtKeyboard from "../QtKeyboard.ts"
import { nodegui } from "./nodegui.ts"

type Fire = (node: QWidget, name: string, payload: unknown) => boolean
type Has = (node: QWidget, name: string) => boolean

const dropEvents: ReadonlyArray<string> = ["dragenter", "dragleave", "drop"]

export const pointerEvents: ReadonlySet<string> = new Set([
  "mousedown",
  "mouseup",
  "click",
  "doubleclick",
  "mousemove",
  "mouseenter",
  "mouseleave",
  "wheel",
  "dragenter",
  "dragleave",
  "drop"
])

const buttons: Readonly<Record<number, Qt.MouseButton>> = { 1: "left", 2: "right", 4: "middle" }

const modifiers = (bits: number) => ({
  ctrl: (bits & QtKeyboard.Modifier.ctrl) !== 0,
  shift: (bits & QtKeyboard.Modifier.shift) !== 0,
  alt: (bits & QtKeyboard.Modifier.alt) !== 0,
  meta: (bits & QtKeyboard.Modifier.meta) !== 0
})

const pointerOf = (native: unknown): Qt.PointerPayload => {
  const { QMouseEvent } = nodegui()
  const event = new QMouseEvent(native as any)
  const at = event.position()
  return {
    x: Math.round(at.x),
    y: Math.round(at.y),
    button: buttons[event.button()] ?? "none",
    ...modifiers(event.modifiers())
  }
}

const after = { afterDefault: true }

const wired = new WeakMap<QWidget, Set<string>>()

/** Starts listening for pointer event `name` on `node`. Idempotent. */
export const wire = (node: QWidget, name: string, fire: Fire, has: Has): void => {
  const { QMouseEvent, QWheelEvent, WidgetEventTypes } = nodegui()
  let names = wired.get(node)
  if (names === undefined) wired.set(node, names = new Set())
  // `click` is built from press and release, so shares their listeners.
  const key = name === "click" ? "mousedown+click" : name
  if (names.has(key)) return
  names.add(key)

  // Fires `name`, and accepts the event so it goes no further up.
  const bubble = (type: WidgetEventTypes, name: string, payload: (native: unknown) => unknown) =>
    node.addEventListener(type, (native: any) => {
      if (fire(node, name, payload(native))) new QMouseEvent(native).accept()
    }, after)

  switch (name) {
    case "mousedown":
      return bubble(WidgetEventTypes.MouseButtonPress, "mousedown", pointerOf)
    case "mouseup":
      return bubble(WidgetEventTypes.MouseButtonRelease, "mouseup", pointerOf)
    case "doubleclick":
      return bubble(WidgetEventTypes.MouseButtonDblClick, "doubleclick", pointerOf)
    case "mousemove":
      // Without tracking, Qt sends moves only while a button is down.
      node.setMouseTracking(true)
      return bubble(WidgetEventTypes.MouseMove, "mousemove", pointerOf)
    case "click": {
      // A press accepted here makes this widget take the release too.
      let pressed: Qt.MouseButton | undefined
      node.addEventListener(WidgetEventTypes.MouseButtonPress, (native: any) => {
        if (!has(node, "click")) return
        const event = new QMouseEvent(native)
        pressed = buttons[event.button()] ?? "none"
        event.accept()
      }, after)
      node.addEventListener(WidgetEventTypes.MouseButtonRelease, (native: any) => {
        if (pressed === undefined) return
        const payload = pointerOf(native)
        const inside = payload.x >= 0 && payload.y >= 0 && payload.x < node.width() && payload.y < node.height()
        if (pressed === payload.button && inside && has(node, "click")) fire(node, "click", payload)
        pressed = undefined
      }, after)
      return
    }
    case "mouseenter":
      return node.addEventListener(WidgetEventTypes.Enter, () => {
        fire(node, "mouseenter", { x: 0, y: 0, button: "none", ...modifiers(0) })
      })
    case "mouseleave":
      return node.addEventListener(WidgetEventTypes.Leave, () => {
        fire(node, "mouseleave", { x: 0, y: 0, button: "none", ...modifiers(0) })
      })
    case "wheel":
      return node.addEventListener(WidgetEventTypes.Wheel, (native: any) => {
        const event = new QWheelEvent(native)
        const at = event.position()
        const delta = event.angleDelta()
        const handled = fire(node, "wheel", {
          x: Math.round(at.x),
          y: Math.round(at.y),
          button: "none",
          // One notch is 120.
          deltaX: delta.x / 120,
          deltaY: delta.y / 120,
          ...modifiers(event.modifiers())
        })
        if (handled) event.accept()
      }, after)
    case "dragenter":
    case "dragleave":
    case "drop":
      return wireDrops(node, names, fire, has)
  }
}

/** Updates drop acceptance on a widget that has drop listeners wired. */
export const syncDrops = (node: QWidget, has: Has): void => {
  if (wired.get(node)?.has("drops") !== true) return
  const { QAbstractScrollArea } = nodegui()
  const active = Arr.some(dropEvents, (name) => has(node, name))
  node.setAcceptDrops(active)
  if (node instanceof QAbstractScrollArea) node.viewport()?.setAcceptDrops(!active)
}

// Drops need the widget to accept drags; all three share these listeners.
// The app owns a drop it listens for, so the widget's own drop handling (a
// field inserting dropped text, a list refusing files) is skipped.
const wireDrops = (node: QWidget, names: Set<string>, fire: Fire, has: Has): void => {
  if (names.has("drops")) return
  const { QAbstractScrollArea, QDropEvent, WidgetEventTypes } = nodegui()
  names.add("drops")
  node.setAcceptDrops(true)
  // Qt delivers a drag to the deepest widget under the pointer that accepts
  // drops. A scroll area's viewport (a field's, a list's) would take it, out
  // of the host's reach: let the drag come to the widget instead.
  if (node instanceof QAbstractScrollArea) node.viewport()?.setAcceptDrops(false)
  const hasAny = (): boolean => Arr.some(dropEvents, (name) => has(node, name))
  const take = (native: any): QDropEvent | undefined => {
    if (!hasAny()) return undefined
    const event = new QDropEvent(native)
    const mime = event.mimeData()
    if (!mime.hasUrls() && !mime.hasText()) return undefined
    event.acceptProposedAction()
    node.setEventProcessed(true)
    return event
  }
  node.addEventListener(WidgetEventTypes.DragEnter, (native: any) => {
    const event = take(native)
    if (event === undefined) return
    const at = event.pos()
    fire(node, "dragenter", { x: at.x, y: at.y })
  })
  node.addEventListener(WidgetEventTypes.DragMove, (native: any) => {
    take(native)
  })
  node.addEventListener(WidgetEventTypes.DragLeave, () => {
    if (!hasAny()) return
    node.setEventProcessed(true)
    fire(node, "dragleave", { x: 0, y: 0 })
  })
  node.addEventListener(WidgetEventTypes.Drop, (native: any) => {
    const event = take(native)
    if (event === undefined) return
    const mime = event.mimeData()
    const at = event.pos()
    const paths = mime.hasUrls()
      ? Arr.map(Arr.filter(mime.urls(), (url) => url.isLocalFile()), (url) => url.toLocalFile())
      : []
    fire(node, "drop", { x: at.x, y: at.y, paths, text: mime.hasText() ? mime.text() : "" })
  })
}
