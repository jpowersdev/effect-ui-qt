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
 * @stability experimental
 * @since 0.0.0
 */
import type * as Component from "@effect/ui/Component"
import * as Renderer from "@effect/ui/Renderer"
import type * as View from "@effect/ui/View"
import {
  QAction,
  QApplication,
  QCheckBox,
  QComboBox,
  QDate,
  QDateEdit,
  type QDialog,
  QDoubleSpinBox,
  QGroupBox,
  QLabel,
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
} from "@nodegui/nodegui"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import type * as Scope from "effect/Scope"
import * as Dialogs from "../internal/dialogs.ts"
import type * as Qt from "../Qt.ts"
import * as QtHost from "../QtHost.ts"
import * as QtKeyboard from "../QtKeyboard.ts"

/** A widget by its text (label, button, checkbox, field) or `#id` (`.attr("id", …)`). */
export type Target = string | QWidget

export interface MountedApp<out Model, in Msg, in Props = never> {
  readonly root: Renderer.Root<Model, Msg, Props>
  readonly window: QMainWindow
  /** Each `Head.title` the window took, in order. */
  readonly titles: ReadonlyArray<string>
  /** Lets Effect, the renderer and Qt's layout finish. */
  readonly settle: Effect.Effect<void>
  /** Every live widget the app made, in creation order, in any window. */
  readonly widgets: () => ReadonlyArray<QWidget>
  /** The one widget `target` names, preferring visible ones. Throws when none or several match. */
  readonly find: (target: Target) => QWidget
  /** The main window's visible texts, top to bottom then left to right, as Qt laid them out. */
  readonly texts: () => ReadonlyArray<string>
  /** `windows` the app opened with `h.window`, still open or not. */
  readonly windows: () => ReadonlyArray<QMainWindow>
  /** Clicks a widget with the left button (a button, checkbox or radio, or any widget with `click`). */
  readonly click: (target: Target) => Effect.Effect<void>
  readonly doubleClick: (target: Target) => Effect.Effect<void>
  /** Asks for a widget's context menu, as a right-click does. */
  readonly rightClick: (target: Target) => Effect.Effect<void>
  /** Moves the pointer into (`true`) or out of a widget. */
  readonly hover: (target: Target, inside?: boolean) => Effect.Effect<void>
  /** Turns the wheel over a widget, in notches; positive is away from the user. */
  readonly wheel: (target: Target, deltaY: number, deltaX?: number) => Effect.Effect<void>
  /** Drops files or text on a widget, delivered as a real drag is. */
  readonly drop: (
    target: Target,
    data: { readonly paths?: ReadonlyArray<string>; readonly text?: string }
  ) => Effect.Effect<void>
  /** Types text into a field, key by key. */
  readonly type: (target: Target, text: string) => Effect.Effect<void>
  /** Return in an `input`. */
  readonly pressEnter: (target: Target) => Effect.Effect<void>
  /** Presses a key (`"escape"`, `"a"`, `"f5"`) on a widget. */
  readonly pressKey: (
    target: Target,
    key: string,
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
  /** The dialog a Command has open, if any. */
  readonly dialog: () => QDialog | undefined
  /** Clicks a button, by index, in the open message box. */
  readonly answerMessageBox: (button: number) => Effect.Effect<void>
  /** Cancels the open dialog. */
  readonly cancelDialog: Effect.Effect<void>
  /** Closes a window as its close button does (the main one by default). True when it stayed open. */
  readonly requestClose: (window?: QMainWindow) => Effect.Effect<boolean>
  readonly resize: (width: number, height: number) => Effect.Effect<void>
  /** Saves a picture of the window's content. */
  readonly grab: (path: string) => void
}

export interface TestOptions extends QtHost.WindowOptions {}

const textOf = (widget: QWidget): string | undefined =>
  widget instanceof QLabel || widget instanceof QPushButton || widget instanceof QCheckBox ||
    widget instanceof QRadioButton || widget instanceof QLineEdit
    ? widget.text()
    : widget instanceof QPlainTextEdit
    ? widget.toPlainText()
    : widget instanceof QComboBox
    ? widget.currentText()
    : widget instanceof QGroupBox
    ? widget.title()
    : undefined

/** Raises a NodeGui signal's JS listeners, as Qt emitting it would. */
const emit = (node: object, signal: string, ...args: ReadonlyArray<unknown>): void => {
  ;(node as unknown as { emitter: { emit(name: string, ...args: ReadonlyArray<unknown>): void } }).emitter.emit(
    signal,
    ...args
  )
}

type Simulating = QWidget & { simulate(kind: string, options?: object): boolean }

/** `widget`, if NodeGui can synthesize input on it (this repo's patch adds that). */
const simulator = (widget: QWidget): Simulating | undefined =>
  typeof (widget as Partial<Simulating>).simulate === "function" ? widget as Simulating : undefined

const simulated = (step: string, widget: QWidget): Simulating => {
  const simulating = simulator(widget)
  if (simulating === undefined) {
    throw new Error(`QtTest.${step} needs NodeGui's QWidget.simulate, which this repo's NodeGui patch adds`)
  }
  return simulating
}

// One round of Qt's events, then a wait past FlexLayout's 10ms layout timer.
// Pumping by hand also covers a process where NodeGui loaded too late to take
// over the run loop, as a test runner's worker does.
const turn = Effect.andThen(
  Effect.sync(() => QApplication.instance().processEvents()),
  Effect.promise(() => new Promise<void>((resolve) => setTimeout(resolve, 15)))
)

// QAbstractItemView::MatchFlag: MatchExactly | MatchRecursive.
const MatchExactlyRecursive = 64

/** Mounts `component` in a window for the life of the Scope. */
export const mount = <Name extends string, Props, Model, Msg, Events, R, V extends View.Elements, RP = never>(
  component: Component.Members<Name, Props, Model, Msg, Events, R, V, any> & QtHost.QtRoot<V>,
  props: Component.PropsInput<Props, never, RP>,
  options?: TestOptions | undefined
): Effect.Effect<MountedApp<Model, Msg, Props>, never, Exclude<R | RP, Qt.Host> | Scope.Scope> =>
  Effect.gen(function*() {
    const titles: Array<string> = []
    // The host's nodes, live, in creation order.
    const live = new Set<object>()
    const dialogs: Array<QDialog> = []
    const win = yield* QtHost.openWindow({ width: 480, height: 320, ...options })
    const host = QtHost.makeHost({
      window: win.window,
      onTitle: (title) => {
        titles.push(title)
        win.window.setWindowTitle(title)
      },
      onCreate: (node) => live.add(node),
      onFree: (node) => live.delete(node)
    })
    const services = QtHost.windowServices(win, {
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
    const settle = Effect.andThen(
      Effect.repeat(turn, { times: 4 }),
      Effect.sync(() => QApplication.instance().processEvents())
    )

    const widgets = () => [...live].filter((node): node is QWidget => node instanceof QWidget)
    const find = (target: Target): QWidget => {
      if (target instanceof QWidget) return target
      let matches = widgets().filter((w) =>
        target.startsWith("#") ? w.objectName() === target.slice(1) : textOf(w) === target
      )
      if (matches.length > 1) matches = matches.filter((w) => w.isVisible())
      if (matches.length !== 1) {
        throw new Error(`QtTest.find(${JSON.stringify(target)}): ${matches.length} widgets match`)
      }
      return matches[0]!
    }
    const findAs = <W extends QWidget>(
      step: string,
      target: Target,
      ...types: ReadonlyArray<new(...args: any) => W>
    ): W => {
      const widget = find(target)
      if (!types.some((type) => widget instanceof type)) {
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
    const openDialog = () => dialogs.findLast(Dialogs.isOpen)

    yield* settle
    return {
      root,
      window: win.window,
      titles,
      settle,
      widgets,
      find,
      texts: () =>
        widgets()
          .filter((w) => w.isVisible() && (textOf(w) ?? "") !== "" && inMain(w))
          .map((w) => {
            const origin = w.mapTo(win.root, new QPoint(0, 0))
            return { text: textOf(w)!, x: origin.x(), y: origin.y() }
          })
          .sort((a, b) => a.y - b.y || a.x - b.x)
          .map((entry) => entry.text),
      windows: () => [...live].filter((node): node is QMainWindow => node instanceof QMainWindow),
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
          if (item === undefined) throw new Error(`QtTest.pickNode: no node ${JSON.stringify(label)}`)
          for (const selected of tree.selectedItems()) selected.setSelected(false)
          item.setSelected(true)
        }),
      setDate: (target, value) =>
        act(() => {
          const [y, m, d] = value.split("-").map(Number)
          findAs("setDate", target, QDateEdit).setDate(new QDate(y!, m!, d!))
        }),
      trigger: (text) =>
        act(() => {
          const action = [...live].find((node): node is QAction =>
            node instanceof QAction && node.property("text").toString() === text
          )
          if (action === undefined) throw new Error(`QtTest.trigger: no action ${JSON.stringify(text)}`)
          if (typeof action.trigger === "function") return action.trigger()
          const checked = action.isCheckable() ? !action.isChecked() : false
          if (action.isCheckable()) action.setChecked(checked)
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
      requestClose: (window = win.window) =>
        Effect.andThen(Effect.sync(() => !window.close()), (refused) => Effect.as(settle, refused)),
      resize: (width, height) => act(() => win.window.resize(width, height)),
      grab: (path) => {
        win.window.grab().save(path)
      }
    } as MountedApp<any, any, any>
  }) as any
