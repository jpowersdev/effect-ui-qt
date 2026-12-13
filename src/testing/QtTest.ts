/**
 * Tests on real Qt widgets: mounts a component in a window (run with
 * `QT_QPA_PLATFORM=offscreen` to keep it off the desktop) and drives it
 * through Qt, so what a test checks is what Qt shows.
 *
 * With this repo's NodeGui patch (`QWidget.simulate`), steps are real input:
 * mouse clicks, typing, key presses and shortcuts through Qt's shortcut
 * handling, drops, the wheel, hovering, context menus. On stock NodeGui they
 * fall back to acting through Qt's API (`click()`, `insert()`), raising a
 * widget's signal on the JS side where NodeGui can't (a select's choice,
 * Enter in a field, a menu action), and the pointer steps aren't available.
 *
 * Needs qode. For logic, prefer `QtPlay` on `TestHost`, which needs no Qt.
 *
 * Provide an app's Layers (a Query's implementation, `RouterStack.layer`)
 * around the whole test, not to `mount` alone: a Layer provided to `mount`
 * closes when `mount` returns.
 *
 * @stability experimental
 * @since 0.1.0
 */
import type {
  QAction,
  QDialog,
  QDoubleSpinBox,
  QLineEdit,
  QListWidget,
  QMainWindow,
  QObject,
  QPlainTextEdit,
  QPushButton,
  QSlider,
  QSpinBox,
  QTableWidget,
  QTabWidget,
  QWidget
} from "@nodegui/nodegui"
import * as Arr from "effect/Array"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Formatter from "effect/Formatter"
import { pipe } from "effect/Function"
import * as Option from "effect/Option"
import * as Order from "effect/Order"
import type * as Scope from "effect/Scope"
import * as Str from "effect/String"
import type * as Component from "effect/ui/Component"
import * as Renderer from "effect/ui/Renderer"
import type * as View from "effect/ui/View"
import * as Dialogs from "../internal/dialogs.ts"
import { parseIsoDate } from "../internal/kinds.ts"
import { hasActionTrigger, hasSimulate, isAlive, loadNodeGui, nodegui } from "../internal/nodegui.ts"
import type * as Qt from "../Qt.ts"
import * as QtHost from "../QtHost.ts"
import * as QtKeyboard from "../QtKeyboard.ts"

/**
 * Names a widget for a {@link MountedApp} step: the widget itself, its text
 * (a label, button, checkbox, radio, field, select's current item or group
 * box title), or `#id` for an element given `.attr("id", …)`.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export type Target = string | QWidget

/**
 * Handle to a component mounted on real Qt widgets by {@link mount}, for
 * driving input and reading what Qt shows.
 *
 * **Details**
 *
 * Each step acts, then settles: it lets Effect, the renderer and Qt's layout
 * finish before the test moves on. A step throws when its target names no
 * widget or several, or a widget that can't take the step.
 *
 * **Gotchas**
 *
 * `doubleClick`, `rightClick`, `hover`, `wheel`, `drop`, `pressKey` and
 * `shortcut` need the repository's NodeGui patch (`QWidget.simulate`) and
 * throw without it. On stock NodeGui, `click`, `type`, `pressEnter`, `choose`
 * and `trigger` act through Qt's API or raise the widget's signal instead of
 * sending real input.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface MountedApp<out Model, in Msg, in Props = never> {
  /** The mounted root, for its `model()` and the rest of `Renderer.Root`. */
  readonly root: Renderer.Root<Model, Msg, Props>
  /** The main window the component is mounted in. */
  readonly window: QMainWindow
  /** Each `Head.title` the window took, in order. */
  readonly titles: ReadonlyArray<string>
  /** Lets Effect, the renderer and Qt's layout finish. */
  readonly settle: Effect.Effect<void>
  /** Returns every live widget the app made, in creation order, in any window. */
  readonly widgets: () => ReadonlyArray<QWidget>
  /** Returns the one widget `target` names, preferring visible ones. Throws when none or several match. */
  readonly find: (target: Target) => QWidget
  /** Returns the main window's visible texts, top to bottom then left to right, as Qt laid them out. */
  readonly texts: () => ReadonlyArray<string>
  /** Returns the windows the app opened with `h.window`, still open or not. */
  readonly windows: () => ReadonlyArray<QMainWindow>
  /** Clicks a widget with the left button (a button, checkbox or radio, or any widget with `click`). */
  readonly click: (target: Target) => Effect.Effect<void>
  /** Double-clicks a widget with the left button. */
  readonly doubleClick: (target: Target) => Effect.Effect<void>
  /** Asks for a widget's context menu, as a right-click does. */
  readonly rightClick: (target: Target) => Effect.Effect<void>
  /** Moves the pointer into a widget, or out of it with `false`. */
  readonly hover: (target: Target, inside?: boolean) => Effect.Effect<void>
  /** Turns the wheel over a widget, in notches; positive is away from the user. */
  readonly wheel: (target: Target, deltaY: number, deltaX?: number) => Effect.Effect<void>
  /** Drops files or text on a widget, delivered as a real drag is. */
  readonly drop: (
    target: Target,
    data: { readonly paths?: ReadonlyArray<string>; readonly text?: string }
  ) => Effect.Effect<void>
  /** Focuses a field (an `input` or `textarea`) and types text into it, key by key. */
  readonly type: (target: Target, text: string) => Effect.Effect<void>
  /** Presses Return in an `input`. */
  readonly pressEnter: (target: Target) => Effect.Effect<void>
  /** Focuses a widget and presses a key (`"escape"`, `"a"`, `"f5"`) on it. */
  readonly pressKey: (
    target: Target,
    key: QtKeyboard.KeyName,
    modifiers?: { readonly ctrl?: boolean; readonly shift?: boolean; readonly alt?: boolean; readonly meta?: boolean }
  ) => Effect.Effect<void>
  /** Presses a key sequence such as `"Ctrl+S"` in the window, through Qt's shortcuts. */
  readonly shortcut: (keys: string) => Effect.Effect<void>
  /** Sets a slider or spin box. */
  readonly slide: (target: Target, value: number) => Effect.Effect<void>
  /** Chooses a select's item, as the user does from its popup. */
  readonly choose: (target: Target, index: number) => Effect.Effect<void>
  /** Selects a list item, table row or tab. */
  readonly pick: (target: Target, index: number) => Effect.Effect<void>
  /** Selects a tree node by its first cell's text. */
  readonly pickNode: (target: Target, label: string) => Effect.Effect<void>
  /** Sets a date input (`"YYYY-MM-DD"`). */
  readonly setDate: (target: Target, value: string) => Effect.Effect<void>
  /** Triggers the menu action labelled `text`, as clicking it in its menu does. */
  readonly trigger: (text: string) => Effect.Effect<void>
  /** Returns the dialog a Command has open, if any. */
  readonly dialog: () => QDialog | undefined
  /** Clicks a button, by index, in the open message box. */
  readonly answerMessageBox: (button: number) => Effect.Effect<void>
  /** Cancels the open dialog. */
  readonly cancelDialog: Effect.Effect<void>
  /**
   * Closes a window as its close button does, the main one by default.
   * Succeeds with `true` when the window stayed open.
   */
  readonly requestClose: (window?: QMainWindow) => Effect.Effect<boolean>
  /** Resizes the main window. */
  readonly resize: (width: number, height: number) => Effect.Effect<void>
  /** Saves a picture of the main window's content to `path`. */
  readonly grab: (path: string) => void
}

/**
 * Options for {@link mount}'s window: its title, size and optional
 * application-wide stylesheet. The window is 480 by 320 unless set.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface TestOptions extends QtHost.WindowOptions {
  /** An application-wide Qt stylesheet, set on the `QApplication`. */
  readonly applicationStyleSheet?: string | undefined
}

const textOf = (widget: QWidget): string | undefined => {
  const { QCheckBox, QComboBox, QGroupBox, QLabel, QLineEdit, QPlainTextEdit, QPushButton, QRadioButton } = nodegui()
  return widget instanceof QLabel || widget instanceof QPushButton || widget instanceof QCheckBox ||
      widget instanceof QRadioButton || widget instanceof QLineEdit
    ? widget.text()
    : widget instanceof QPlainTextEdit
    ? widget.toPlainText()
    : widget instanceof QComboBox
    ? widget.currentText()
    : widget instanceof QGroupBox
    ? widget.title()
    : undefined
}

/** Raises a NodeGui signal's JS listeners, as Qt emitting it would. */
const emit = (node: object, signal: string, ...args: ReadonlyArray<unknown>): void => {
  ;(node as unknown as { emitter: { emit(name: string, ...args: ReadonlyArray<unknown>): void } }).emitter.emit(
    signal,
    ...args
  )
}

type Simulating = QWidget & { simulate(kind: string, options?: object): boolean }

/** `widget`, if NodeGui can synthesize input on it (this repo's patch adds that). */
const simulator = (widget: QWidget): Simulating | undefined => hasSimulate() ? widget as Simulating : undefined

const simulated = (step: string, widget: QWidget): Simulating => {
  const simulating = simulator(widget)
  if (simulating === undefined) {
    throw new Error(`QtTest.${step} needs NodeGui's QWidget.simulate, which this repo's NodeGui patch adds`)
  }
  return simulating
}

// One round of Qt's events, then a wait past stock FlexLayout's 10ms layout
// timer (the NodeGui patch lays out at once; tests also run on stock NodeGui).
// Pumping by hand also covers a process where NodeGui loaded too late to take
// over the run loop, as a test runner's worker does.
const turn = Effect.andThen(
  Effect.sync(() => nodegui().QApplication.instance().processEvents()),
  // A real wait, whatever Clock the test provides: a TestClock would never end an Effect.sleep.
  // oxlint-disable-next-line effecttsgo/global-timers, effecttsgo/new-promise -- see above
  Effect.promise(() => new Promise<void>((resolve) => setTimeout(resolve, 15)))
)

// QAbstractItemView::MatchFlag: MatchExactly | MatchRecursive.
const MatchExactlyRecursive = 64

// The texts' reading order: top to bottom, then left to right.
type Placed = { readonly x: number; readonly y: number }
const byY = Order.mapInput(Order.Number, (placed: Placed) => placed.y)
const byX = Order.mapInput(Order.Number, (placed: Placed) => placed.x)

/**
 * Mounts `component` with `props` in a window of real Qt widgets for the life
 * of the current Scope, settles, and returns a {@link MountedApp} for driving
 * input and reading what Qt shows.
 *
 * **When to use**
 *
 * Use when what matters is what Qt does with the view: layout, focus, a
 * controlled field putting back an edit, real dialogs and menus.
 *
 * **Gotchas**
 *
 * - Runs only under qode. Set `QT_QPA_PLATFORM=offscreen` to keep the window
 *   off the desktop.
 * - A Layer provided to `mount` alone closes when `mount` returns. Provide the
 *   app's Layers around the whole test.
 *
 * **Example** (Clicking a real button)
 *
 * ```ts import.meta.vitest
 * import { UiSchema } from "effect/ui"
 * import { Qt } from "@jpowersdev/effect-ui-qt"
 * import { QtTest } from "@jpowersdev/effect-ui-qt/testing"
 * import { Effect, Schema } from "effect"
 *
 * const Msg = UiSchema.TaggedEnum({ Incremented: {} })
 *
 * const Counter = Qt.component({ name: "Counter", model: Schema.Finite, message: Msg }).make({
 *   init: () => 0,
 *   update: { Incremented: ($) => $.model + 1 },
 *   view: (h, count) =>
 *     h.view.children(
 *       h.text.children(`Clicked ${count} times`),
 *       h.button.on("clicked", Msg.Incremented()).children("Add one")
 *     )
 * })
 *
 * await Effect.gen(function*() {
 *   const app = yield* QtTest.mount(Counter, {})
 *   yield* app.click("Add one")
 *   yield* app.click("Add one")
 *   return app.texts()
 * }).pipe(Effect.scoped, Effect.runPromise) // => ["Clicked 2 times", "Add one"]
 * ```
 *
 * @see `QtPlay.make` to test the same component on `TestHost`, without Qt.
 * @stability experimental
 * @category constructors
 * @since 0.1.0
 */
export const mount = <Name extends string, Props, Model, Msg, Events, R, V extends View.Elements, RP = never>(
  component: Component.Members<Name, Props, Model, Msg, Events, R, V, any> & QtHost.QtRoot<V>,
  props: Component.PropsInput<Props, never, RP>,
  options?: TestOptions
): Effect.Effect<MountedApp<Model, Msg, Props>, never, Exclude<R | RP, Qt.Host> | Scope.Scope> =>
  Effect.gen(function*() {
    const {
      QAction,
      QApplication,
      QCheckBox,
      QComboBox,
      QDateEdit,
      QDoubleSpinBox,
      QLineEdit,
      QListWidget,
      QMainWindow,
      QPlainTextEdit,
      QPoint,
      QPushButton,
      QRadioButton,
      QSlider,
      QSpinBox,
      QTableWidget,
      QTabWidget,
      QTreeWidget,
      QWidget
    } = yield* loadNodeGui
    const titles: Array<string> = []
    // The host's nodes, live, in creation order.
    const live = new Set<object>()
    const dialogs: Array<QDialog> = []
    // Removed nodes, deleted at the next `settle`. The host's `deleteLater`
    // waits for Qt's own event loop, which doesn't run offscreen: this pumps
    // Qt's events by hand. By `settle`, the event that removed them is over.
    const doomed: Array<QObject> = []
    const reap = () => {
      for (const node of doomed.splice(0)) {
        // Qt deletes a node's children with it, and NodeGui then clears their wrappers.
        if (isAlive(node)) node.delete()
      }
    }
    yield* Effect.addFinalizer(() => Effect.sync(reap))
    // The window's own `deleteLater` waits for Qt's event loop too: once the
    // scope has closed it, it goes with the nodes still to delete.
    let opened: QMainWindow | undefined
    yield* Effect.addFinalizer(() =>
      Effect.sync(() => {
        if (opened !== undefined) doomed.push(opened)
      })
    )
    const win = yield* QtHost.openWindow({ width: 480, height: 320, ...options })
    opened = win.window
    if (options?.applicationStyleSheet !== undefined) {
      yield* Effect.sync(() => QApplication.instance().setStyleSheet(options.applicationStyleSheet!))
    }
    const host = QtHost.makeHost({
      window: win.window,
      onTitle: (title) => {
        titles.push(title)
        win.window.setWindowTitle(title)
      },
      onCreate: (node) => live.add(node),
      onFree: (node) => live.delete(node),
      dispose: (node) => doomed.push(node)
    })
    const services = yield* QtHost.makeWindowServices(win, {
      onDialog: (dialog) => {
        dialogs.push(dialog)
      }
    })
    const root = yield* Effect.provideContext(
      Renderer.mount(component as any, props as any, win.root),
      services.pipe(Context.add(Renderer.Renderer, { host }))
    )
    win.window.show()
    // Nested layouts each take a round.
    const settle = turn.pipe(
      Effect.repeat({ times: 4 }),
      Effect.andThen(Effect.sync(() => {
        QApplication.instance().processEvents()
        reap()
      }))
    )

    const widgets = () => Arr.filter(Arr.fromIterable(live), (node): node is QWidget => node instanceof QWidget)
    const find = (target: Target): QWidget => {
      if (target instanceof QWidget) return target
      let matches = Arr.filter(
        widgets(),
        (w) => Str.startsWith(target, "#") ? w.objectName() === Str.slice(target, 1) : textOf(w) === target
      )
      if (matches.length > 1) matches = Arr.filter(matches, (w) => w.isVisible())
      if (matches.length !== 1) {
        throw new Error(`QtTest.find(${Formatter.formatJson(target)}): ${matches.length} widgets match`)
      }
      return matches[0]!
    }
    const findAs = <W extends QWidget>(
      step: string,
      target: Target,
      ...types: ReadonlyArray<new(...args: any) => W>
    ): W => {
      const widget = find(target)
      if (!Arr.some(types, (type) => widget instanceof type)) {
        throw new Error(`QtTest.${step}: a ${widget.constructor.name} can't do that`)
      }
      return widget as W
    }
    const inMain = (widget: QWidget): boolean => {
      for (let at: QWidget | null = widget.parentWidget(); at !== null; at = at.parentWidget()) {
        if (at === win.root) return true
      }
      return false
    }
    const act = (f: () => void) => Effect.andThen(Effect.sync(f), settle)
    const openDialog = () => Option.getOrUndefined(Arr.findLast(dialogs, Dialogs.isOpen))

    yield* settle
    return {
      root,
      window: win.window,
      titles,
      settle,
      widgets,
      find,
      texts: () =>
        pipe(
          widgets(),
          Arr.filter((w) => w.isVisible() && (textOf(w) ?? "") !== "" && inMain(w)),
          Arr.map((w) => {
            const origin = w.mapTo(win.root, new QPoint(0, 0))
            return { text: textOf(w)!, x: origin.x(), y: origin.y() }
          }),
          Arr.sort(Order.combine(byY, byX)),
          Arr.map((entry) => entry.text)
        ),
      windows: () => Arr.filter(Arr.fromIterable(live), (node): node is QMainWindow => node instanceof QMainWindow),
      click: (target) =>
        act(() => {
          const widget = find(target)
          const simulating = simulator(widget)
          // A checkbox or radio takes clicks on its box and label only, which
          // start at its left edge, not across its whole (perhaps stretched) width.
          const onBox = widget instanceof QCheckBox || widget instanceof QRadioButton
          if (simulating !== undefined) simulating.simulate("mouseClick", onBox ? { x: 8 } : {})
          else (findAs<QWidget>("click", widget, QPushButton, QCheckBox, QRadioButton) as QPushButton).click()
        }),
      doubleClick: (target) => act(() => simulated("doubleClick", find(target)).simulate("mouseDoubleClick")),
      rightClick: (target) => act(() => simulated("rightClick", find(target)).simulate("contextMenu")),
      hover: (target, inside = true) =>
        act(() => simulated("hover", find(target)).simulate(inside ? "enter" : "leave")),
      wheel: (target, deltaY, deltaX = 0) =>
        act(() => simulated("wheel", find(target)).simulate("wheel", { deltaX, deltaY })),
      drop: (target, data) =>
        act(() => {
          simulated("drop", find(target)).simulate("drop", {
            ...(data.paths === undefined ? {} : { paths: [...data.paths] }),
            ...(data.text === undefined ? {} : { text: data.text })
          })
        }),
      type: (target, text) =>
        act(() => {
          const widget = findAs<QLineEdit | QPlainTextEdit>("type", target, QLineEdit, QPlainTextEdit)
          widget.setFocus()
          const simulating = simulator(widget)
          if (simulating !== undefined) simulating.simulate("keyClicks", { text })
          else if (widget instanceof QLineEdit) widget.insert(text)
          else widget.insertPlainText(text)
        }),
      pressEnter: (target) =>
        act(() => {
          const field = findAs("pressEnter", target, QLineEdit)
          const simulating = simulator(field)
          if (simulating !== undefined) simulating.simulate("keyClick", { key: QtKeyboard.keyCode("return") })
          else emit(field, "returnPressed")
        }),
      pressKey: (target, key, modifiers = {}) =>
        act(() => {
          const widget = simulated("pressKey", find(target))
          widget.setFocus()
          widget.simulate("keyClick", { key: QtKeyboard.keyCode(key), modifiers: QtKeyboard.modifierBits(modifiers) })
        }),
      shortcut: (keys) => act(() => simulated("shortcut", win.root).simulate("keySequence", { keys })),
      slide: (target, value) =>
        act(() =>
          (findAs<QWidget>("slide", target, QSlider, QSpinBox, QDoubleSpinBox) as QSlider | QSpinBox | QDoubleSpinBox)
            .setValue(value)
        ),
      choose: (target, index) =>
        act(() => {
          const select = findAs("choose", target, QComboBox)
          const simulating = simulator(select)
          if (simulating !== undefined) {
            // As the keyboard chooses: Home, then Down to the item.
            simulating.simulate("keyClick", { key: QtKeyboard.keyCode("home") })
            for (let i = 0; i < index; i++) simulating.simulate("keyClick", { key: QtKeyboard.keyCode("down") })
          } else {
            select.setCurrentIndex(index)
            emit(select, "activated", index)
          }
        }),
      pick: (target, index) =>
        act(() => {
          const widget = findAs<QListWidget | QTableWidget | QTabWidget>(
            "pick",
            target,
            QListWidget,
            QTableWidget,
            QTabWidget
          )
          if (widget instanceof QListWidget) widget.setCurrentRow(index)
          else if (widget instanceof QTableWidget) widget.setCurrentCell(index, 0)
          else widget.setCurrentIndex(index)
        }),
      pickNode: (target, label) =>
        act(() => {
          const tree = findAs("pickNode", target, QTreeWidget)
          const item = tree.findItems(label, MatchExactlyRecursive, 0)[0]
          if (item === undefined) throw new Error(`QtTest.pickNode: no node ${Formatter.formatJson(label)}`)
          for (const selected of tree.selectedItems()) selected.setSelected(false)
          item.setSelected(true)
        }),
      setDate: (target, value) =>
        act(() => {
          const parsed = parseIsoDate(value)
          if (parsed === undefined) throw new Error(`QtTest.setDate: invalid ISO date ${Formatter.formatJson(value)}`)
          findAs("setDate", target, QDateEdit).setDate(parsed)
        }),
      trigger: (text) =>
        act(() => {
          const action = Option.getOrUndefined(Arr.findFirst(Arr.fromIterable(live), (node): node is QAction =>
            node instanceof QAction && node.property("text").toString() === text))
          if (action === undefined) {
            throw new Error(`QtTest.trigger: no action ${Formatter.formatJson(text)}`)
          }
          if (hasActionTrigger()) {
            return action.trigger()
          }
          const checked = action.isCheckable() ? !action.isChecked() : false
          if (action.isCheckable()) {
            action.setChecked(checked)
          }
          emit(action, "triggered", checked)
        }),
      dialog: openDialog,
      answerMessageBox: (button) =>
        act(() => {
          const dialog = openDialog()
          const target = dialog === undefined ? undefined : Dialogs.buttonsOf(dialog)[button]
          if (target === undefined) throw new Error(`QtTest.answerMessageBox: no button ${button} open`)
          target.click()
        }),
      cancelDialog: act(() => {
        const dialog = openDialog()
        if (dialog === undefined) throw new Error("QtTest.cancelDialog: no dialog open")
        dialog.reject()
      }),
      requestClose: (window = win.window) => Effect.tap(Effect.sync(() => !window.close()), () => settle),
      resize: (width, height) => act(() => win.window.resize(width, height)),
      grab: (path) => {
        win.window.grab().save(path)
      }
    } as MountedApp<any, any, any>
  }) as any
