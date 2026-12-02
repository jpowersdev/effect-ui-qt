/**
 * Fakes for the Qt window: window events to fire from a test, and a `Qt.Host`
 * that records what Commands asked of it. For tests on `@effect/ui`'s
 * `TestHost`, which need no Qt at all.
 *
 * @stability experimental
 * @since 0.0.0
 */
import type * as NG from "@nodegui/nodegui"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Qt from "../Qt.ts"
import * as QtSubscription from "../QtSubscription.ts"

/** Fires window events at the app's `QtSubscription`s. */
export interface TestQtEvents {
  /** A key the focused widget passed on. True when a listener prevented it. */
  readonly pressKey: (key: string, details?: Partial<Omit<Qt.KeyPayload, "key">>) => boolean
  readonly resize: (width: number, height: number) => void
  readonly activate: (active: boolean) => void
  /** The user asks to close the window. True when the app refused. */
  readonly requestClose: () => boolean
  /** Activates a `QtSubscription.shortcuts` key sequence. True when one listened. */
  readonly pressShortcut: (keys: string) => boolean
  readonly fire: <K extends keyof QtSubscription.WindowEvents>(
    event: K,
    payload: Partial<QtSubscription.WindowEvents[K]>
  ) => boolean
}

export const TestQtEvents: Context.Service<TestQtEvents, TestQtEvents> = Context.Service<TestQtEvents>(
  "@jpowersdev/effect-ui-qt/testing/TestQtEvents"
)

/** A key payload with defaults: no modifiers, and a single character types itself. */
export const keyPayload = (key: string, details?: Partial<Omit<Qt.KeyPayload, "key">> | undefined): Qt.KeyPayload => ({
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

/** Builds the fake: it is both the app's `GlobalEvents` and the test's handle. */
export const make = (): QtSubscription.GlobalEvents & TestQtEvents => {
  const listeners = new Set<{ readonly event: string; readonly listener: Listener }>()
  const shortcuts = new Map<string, Set<() => void>>()
  const fire: TestQtEvents["fire"] = (event, partial) => {
    let prevented = false
    const preventDefault = () => {
      prevented = true
    }
    for (const entry of [...listeners]) {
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

/** What a Command asked of the recording `Qt.Host`. */
export type HostAction =
  | { readonly _tag: "Focus"; readonly node: NG.QWidget }
  | { readonly _tag: "Blur"; readonly node: NG.QWidget }
  | { readonly _tag: "ScrollTo"; readonly node: NG.QScrollArea; readonly value: Qt.ScrollPosition }
  | { readonly _tag: "ScrollBy"; readonly node: NG.QScrollArea; readonly value: Qt.ScrollPosition }
  | { readonly _tag: "Measure"; readonly node: NG.QWidget }
  | { readonly _tag: "FileDialog"; readonly options: Qt.FileDialogOptions }
  | { readonly _tag: "MessageBox"; readonly options: Qt.MessageBoxOptions }
  | { readonly _tag: "Quit" }

/** The recording `Qt.Host`'s handle for a test. */
export interface TestQtHost {
  readonly actions: ReadonlyArray<HostAction>
  readonly clipboard: Map<Qt.ClipboardMode, string>
  /** The rect `measure` answers with. */
  readonly rect: (rect: Qt.Rect) => void
  /**
   * What the user picks in the next file dialog: paths, or none to cancel.
   * Unanswered dialogs are cancelled.
   */
  readonly answerFileDialog: (paths: ReadonlyArray<string>) => void
  /** Which button the user clicks in the next message box, by index; `undefined` closes it. */
  readonly answerMessageBox: (button: number | undefined) => void
  readonly clear: () => void
}

export const TestQtHost: Context.Service<TestQtHost, TestQtHost> = Context.Service<TestQtHost>(
  "@jpowersdev/effect-ui-qt/testing/TestQtHost"
)

/** A `Qt.Host` that records each call. Under `TestHost` its nodes are test elements. */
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
    fileDialog: async (options) => {
      actions.push({ _tag: "FileDialog", options })
      return fileAnswers.shift() ?? []
    },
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
 * Provides the fake window events (as `GlobalEvents` and `TestQtEvents`) and
 * the recording host (as `Qt.Host` and `TestQtHost`). Use beside
 * `TestHost.layer()`.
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

/** Fires a key at the window. */
export const pressKey = (
  key: string,
  details?: Partial<Omit<Qt.KeyPayload, "key">>
): Effect.Effect<boolean, never, TestQtEvents> => TestQtEvents.useSync((events) => events.pressKey(key, details))

/** Activates a shortcut. */
export const pressShortcut = (keys: string): Effect.Effect<boolean, never, TestQtEvents> =>
  TestQtEvents.useSync((events) => events.pressShortcut(keys))

/** Asks to close the window. True when the app refused. */
export const requestClose: Effect.Effect<boolean, never, TestQtEvents> = TestQtEvents.useSync((events) =>
  events.requestClose()
)

/** Resizes the window. */
export const resize = (width: number, height: number): Effect.Effect<void, never, TestQtEvents> =>
  TestQtEvents.useSync((events) => events.resize(width, height))
