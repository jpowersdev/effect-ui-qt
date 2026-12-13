/**
 * Fakes for the Qt window: window events to fire from a test, and a `Qt.Host`
 * that records what Commands asked of it. For tests on `effect/ui`'s
 * `TestHost`, which need no Qt at all.
 *
 * `QtPlay` makes its own when the test doesn't provide {@link layer}. Provide
 * it to fire window events from the test, to see what Commands asked of the
 * host, or to say what the user answers in a dialog.
 *
 * @stability experimental
 * @since 0.1.0
 */
import type * as NG from "@nodegui/nodegui"
import * as Arr from "effect/Array"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Qt from "../Qt.ts"
import type * as QtKeyboard from "../QtKeyboard.ts"
import * as QtSubscription from "../QtSubscription.ts"

/**
 * Control interface for firing window events at the app's `QtSubscription`s
 * in tests on `TestHost`.
 *
 * @stability experimental
 * @category services
 * @since 0.1.0
 */
export interface TestQtEvents {
  /**
   * Fires a `keypress`, as a key the focused widget passed on to the window
   * does. Returns whether a listener prevented it.
   */
  readonly pressKey: (key: QtKeyboard.KeyName, details?: Partial<Omit<Qt.KeyPayload, "key">>) => boolean
  /** Fires a `resize` with the window's new size. */
  readonly resize: (width: number, height: number) => void
  /** Fires an `activation`, as the window gaining (`true`) or losing focus does. */
  readonly activate: (active: boolean) => void
  /** Fires a `close`, as the user asking to close the window does. Returns whether the app refused. */
  readonly requestClose: () => boolean
  /**
   * Activates a `QtSubscription.shortcuts` key sequence such as `"Ctrl+Q"`.
   * Returns whether one shortcut listened; as in Qt, a sequence two shortcuts
   * listen for activates neither.
   */
  readonly pressShortcut: (keys: string) => boolean
  /**
   * Fires any window event, filling the fields `payload` leaves out with
   * defaults. Returns whether a listener prevented it.
   */
  readonly fire: <K extends keyof QtSubscription.WindowEvents>(
    event: K,
    payload: Partial<QtSubscription.WindowEvents[K]>
  ) => boolean
}

/**
 * The {@link TestQtEvents} service, provided by {@link layer}.
 *
 * @stability experimental
 * @category services
 * @since 0.1.0
 */
// oxlint-disable-next-line effecttsgo/service-not-as-class -- an interface and its tag, as effect/ui's own TestHost; a class would change the public type
export const TestQtEvents: Context.Service<TestQtEvents, TestQtEvents> = Context.Service<TestQtEvents>(
  "@jpowersdev/effect-ui-qt/testing/TestQtEvents"
)

/**
 * Builds a key payload, filling the fields `details` leaves out.
 *
 * **Details**
 *
 * Each modifier, `repeat` and `editable` defaults to `false`. `text` defaults
 * to the key itself when it is a single character, as the key types it, and
 * to `""` otherwise.
 *
 * **Example** (Filling a key's fields)
 *
 * ```ts import.meta.vitest
 * import { TestQtEvents } from "@jpowersdev/effect-ui-qt/testing"
 *
 * TestQtEvents.keyPayload("a").text // => "a"
 * TestQtEvents.keyPayload("escape").text // => ""
 * TestQtEvents.keyPayload("s", { ctrl: true }).ctrl // => true
 * ```
 *
 * @stability experimental
 * @category constructors
 * @since 0.1.0
 */
export const keyPayload = (key: QtKeyboard.KeyName, details?: Partial<Omit<Qt.KeyPayload, "key">>): Qt.KeyPayload => ({
  key,
  text: details?.text ?? (key.length === 1 ? key : ""),
  ctrl: details?.ctrl ?? false,
  shift: details?.shift ?? false,
  alt: details?.alt ?? false,
  meta: details?.meta ?? false,
  repeat: details?.repeat ?? false,
  editable: details?.editable ?? false
})

const defaults: { readonly [K in keyof QtSubscription.WindowEvents]: QtSubscription.WindowEvents[K] } = {
  keypress: keyPayload(""),
  resize: { width: 480, height: 320 },
  close: {},
  activation: { active: true }
}

type Listener = (payload: any, preventDefault: () => void) => void

/**
 * Creates a fresh in-memory window event source: both the app's
 * `QtSubscription.GlobalEvents` and the test's {@link TestQtEvents} handle.
 *
 * **When to use**
 *
 * Use to provide the events yourself, such as to share one source between
 * services; {@link layer} provides one for a test.
 *
 * **Example** (Preventing a key)
 *
 * ```ts import.meta.vitest
 * import { TestQtEvents } from "@jpowersdev/effect-ui-qt/testing"
 *
 * const events = TestQtEvents.make()
 * events.listen("keypress", (payload, preventDefault) => {
 *   if (payload.key === "escape") preventDefault()
 * })
 *
 * events.pressKey("escape") // => true
 * events.pressKey("a") // => false
 * ```
 *
 * @stability experimental
 * @category constructors
 * @since 0.1.0
 */
export const make = (): QtSubscription.GlobalEvents & TestQtEvents => {
  const listeners = new Set<{ readonly event: string; readonly listener: Listener }>()
  const shortcuts = new Map<string, Set<() => void>>()
  const fire: TestQtEvents["fire"] = (event, partial) => {
    let prevented = false
    const preventDefault = () => {
      prevented = true
    }
    // A copy: a listener may remove itself.
    for (const entry of Arr.fromIterable(listeners)) {
      if (entry.event !== event || !listeners.has(entry)) continue
      entry.listener({ ...defaults[event], ...partial, defaultPrevented: prevented }, preventDefault)
    }
    return prevented
  }
  return {
    listen: (event, listener) => {
      const entry = { event, listener: listener as Listener }
      listeners.add(entry)
      return () => {
        listeners.delete(entry)
      }
    },
    shortcut: (keys, listener) => {
      let set = shortcuts.get(keys)
      if (set === undefined) shortcuts.set(keys, set = new Set())
      set.add(listener)
      return () => {
        set.delete(listener)
      }
    },
    fire,
    pressKey: (key, details) => fire("keypress", keyPayload(key, details)),
    resize: (width, height) => {
      fire("resize", { width, height })
    },
    activate: (active) => {
      fire("activation", { active })
    },
    requestClose: () => fire("close", {}),
    pressShortcut: (keys) => {
      const set = shortcuts.get(keys)
      // Qt fires neither of two shortcuts on one key sequence.
      if (set === undefined || set.size !== 1) return false
      for (const listener of set) listener()
      return true
    }
  }
}

/**
 * A call a Command made on the recording `Qt.Host`, as {@link TestQtHost}'s
 * `actions` lists it.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export type HostAction =
  | { readonly _tag: "Focus"; readonly node: NG.QWidget }
  | { readonly _tag: "Blur"; readonly node: NG.QWidget }
  | { readonly _tag: "ScrollTo"; readonly node: NG.QScrollArea; readonly value: Qt.ScrollPosition }
  | { readonly _tag: "ScrollBy"; readonly node: NG.QScrollArea; readonly value: Qt.ScrollPosition }
  | { readonly _tag: "Measure"; readonly node: NG.QWidget }
  | { readonly _tag: "FileDialog"; readonly options: Qt.FileDialogOptions }
  | { readonly _tag: "MessageBox"; readonly options: Qt.MessageBoxOptions }
  | { readonly _tag: "Quit" }

/**
 * Control interface for the recording `Qt.Host`: what Commands asked of it,
 * and what the user answers in its dialogs.
 *
 * **Details**
 *
 * Dialog answers queue up, one per dialog, in order. A file dialog with no
 * answer queued is cancelled, and a message box with none is closed.
 *
 * @stability experimental
 * @category services
 * @since 0.1.0
 */
export interface TestQtHost {
  /** Every call a Command made, in order, except clipboard reads and writes. */
  readonly actions: ReadonlyArray<HostAction>
  /** In-memory clipboard text, by mode. Set entries to seed reads. */
  readonly clipboard: Map<Qt.ClipboardMode, string>
  /** Sets the rect `measure` answers with. */
  readonly rect: (rect: Qt.Rect) => void
  /** Queues what the user picks in the next file dialog: paths, or none to cancel. */
  readonly answerFileDialog: (paths: ReadonlyArray<string>) => void
  /** Queues which button the user clicks in the next message box, by index; `undefined` closes it. */
  readonly answerMessageBox: (button: number | undefined) => void
  /** Forgets the recorded `actions`. */
  readonly clear: () => void
}

/**
 * The {@link TestQtHost} service, provided by {@link layer}.
 *
 * @stability experimental
 * @category services
 * @since 0.1.0
 */
// oxlint-disable-next-line effecttsgo/service-not-as-class -- an interface and its tag, as effect/ui's own TestHost; a class would change the public type
export const TestQtHost: Context.Service<TestQtHost, TestQtHost> = Context.Service<TestQtHost>(
  "@jpowersdev/effect-ui-qt/testing/TestQtHost"
)

/**
 * Creates a fake `Qt.Host` that records each call a Command makes, with its
 * {@link TestQtHost} handle.
 *
 * **Details**
 *
 * `measure` answers with `initialRect` until `rect` sets another. Under
 * `TestHost` the nodes it records are test elements, not widgets.
 *
 * @stability experimental
 * @category constructors
 * @since 0.1.0
 */
export const makeHostRecorder = (
  initialRect: Qt.Rect = { x: 0, y: 0, width: 480, height: 320 }
): Context.Service.Shape<typeof Qt.Host> & TestQtHost => {
  const actions: Array<HostAction> = []
  const clipboard = new Map<Qt.ClipboardMode, string>()
  const fileAnswers: Array<ReadonlyArray<string>> = []
  const boxAnswers: Array<number | undefined> = []
  let currentRect = initialRect
  return {
    actions,
    clipboard,
    rect: (next) => {
      currentRect = next
    },
    answerFileDialog: (paths) => {
      fileAnswers.push(paths)
    },
    answerMessageBox: (button) => {
      boxAnswers.push(button)
    },
    // oxlint-disable-next-line effecttsgo/async-function -- Qt.Host's dialogs return a Promise
    fileDialog: async (options) => {
      actions.push({ _tag: "FileDialog", options })
      return fileAnswers.shift() ?? []
    },
    // oxlint-disable-next-line effecttsgo/async-function -- Qt.Host's dialogs return a Promise
    messageBox: async (options) => {
      actions.push({ _tag: "MessageBox", options })
      return boxAnswers.shift()
    },
    clear: () => {
      actions.length = 0
    },
    focus: (node) => {
      actions.push({ _tag: "Focus", node })
    },
    blur: (node) => {
      actions.push({ _tag: "Blur", node })
    },
    scrollTo: (node, value) => {
      actions.push({ _tag: "ScrollTo", node, value })
    },
    scrollBy: (node, value) => {
      actions.push({ _tag: "ScrollBy", node, value })
    },
    measure: (node) => {
      actions.push({ _tag: "Measure", node })
      return currentRect
    },
    readClipboard: (mode) => clipboard.get(mode) ?? "",
    writeClipboard: (text, mode) => {
      clipboard.set(mode, text)
    },
    quit: () => {
      actions.push({ _tag: "Quit" })
    }
  }
}

/**
 * Provides fresh fake window events, as `QtSubscription.GlobalEvents` and
 * {@link TestQtEvents}, and a recording host, as `Qt.Host` and
 * {@link TestQtHost}.
 *
 * **When to use**
 *
 * Use with `TestHost.layer()` when a test fires window events, checks what
 * Commands asked of the host, or answers a dialog. `QtPlay` uses these
 * instead of its own.
 *
 * **Example** (Answering a message box)
 *
 * ```ts import.meta.vitest
 * import { Component, UiSchema } from "effect/ui"
 * import { Locator, TestHost } from "effect/ui/testing"
 * import { Qt, QtCommand } from "@jpowersdev/effect-ui-qt"
 * import { QtPlay, TestQtEvents } from "@jpowersdev/effect-ui-qt/testing"
 * import { Effect, Layer, Option, Schema } from "effect"
 *
 * const Msg = UiSchema.TaggedEnum({ RequestedClear: {}, Cleared: {} })
 *
 * const Notes = Qt.component({ name: "Notes", model: Schema.Finite, message: Msg }).make({
 *   init: () => 3,
 *   update: {
 *     RequestedClear: ($) =>
 *       $.run(QtCommand.messageBox(
 *         { text: "Remove all notes?", buttons: ["Remove", "Cancel"] },
 *         (choice) => Option.contains(choice, "Remove") ? Msg.Cleared() : Component.noop
 *       )),
 *     Cleared: () => 0
 *   },
 *   view: (h, count) =>
 *     h.view.children(
 *       h.text.children(`${count} notes`),
 *       h.button.on("clicked", Msg.RequestedClear()).children("Clear")
 *     )
 * })
 *
 * await Effect.gen(function*() {
 *   const play = yield* QtPlay.make(Notes, {})
 *   const host = yield* TestQtEvents.TestQtHost
 *   host.answerMessageBox(1)
 *   yield* play.click("Clear")
 *   yield* play.expect(Locator.text("3 notes")).toExist()
 *   host.answerMessageBox(0)
 *   yield* play.click("Clear")
 *   yield* play.expect(Locator.text("0 notes")).toExist()
 *   return host.actions.length
 * }).pipe(Effect.scoped, Effect.provide(Layer.merge(TestHost.layer(), TestQtEvents.layer)), Effect.runPromise) // => 2
 * ```
 *
 * @stability experimental
 * @category layers
 * @since 0.1.0
 */
export const layer: Layer.Layer<TestQtEvents | TestQtHost | Qt.Host> = Layer.effectContext(
  Effect.sync(() => {
    const events = make()
    const host = makeHostRecorder()
    return Context.make(TestQtEvents, events).pipe(
      Context.add(QtSubscription.GlobalEvents, events),
      Context.add(TestQtHost, host),
      Context.add(Qt.Host, host)
    )
  })
)

/**
 * Fires a `keypress` at the window through {@link TestQtEvents}. Succeeds with
 * whether a listener prevented it.
 *
 * @stability experimental
 * @category testing
 * @since 0.1.0
 */
export const pressKey = (
  key: QtKeyboard.KeyName,
  details?: Partial<Omit<Qt.KeyPayload, "key">>
): Effect.Effect<boolean, never, TestQtEvents> => TestQtEvents.useSync((events) => events.pressKey(key, details))

/**
 * Activates a `QtSubscription.shortcuts` key sequence such as `"Ctrl+Q"`
 * through {@link TestQtEvents}. Succeeds with whether one shortcut listened.
 *
 * @stability experimental
 * @category testing
 * @since 0.1.0
 */
export const pressShortcut = (keys: string): Effect.Effect<boolean, never, TestQtEvents> =>
  TestQtEvents.useSync((events) => events.pressShortcut(keys))

/**
 * Fires a `close` at the window through {@link TestQtEvents}, as the user
 * asking to close it does. Succeeds with whether the app refused.
 *
 * @stability experimental
 * @category testing
 * @since 0.1.0
 */
export const requestClose: Effect.Effect<boolean, never, TestQtEvents> = TestQtEvents.useSync((events) =>
  events.requestClose()
)

/**
 * Fires a `resize` at the window through {@link TestQtEvents}.
 *
 * @stability experimental
 * @category testing
 * @since 0.1.0
 */
export const resize = (width: number, height: number): Effect.Effect<void, never, TestQtEvents> =>
  TestQtEvents.useSync((events) => events.resize(width, height))
