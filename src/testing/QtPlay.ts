/**
 * Interaction tests for Qt components on `effect/ui`'s `TestHost`: steps
 * that act as a user does (click, type, choose, slide, press keys and
 * shortcuts, close the window) and settle on their own. No Qt is loaded, so
 * these tests run fast and need no window.
 *
 * `QtPlay` extends `effect/ui`'s `Play` with Qt's elements and events. It
 * keeps Qt's focus for the test tree: a click or `focused(true)` moves it,
 * sending `blur` to the element that had it, then `focus`. A key goes to the
 * focused element's `keydown` (or its nearest ancestor's) first, then, unless
 * a handler prevented it, to the window's `QtSubscription.onKeyPress`.
 *
 * Widget behavior is not simulated: a `list` doesn't move its selection on
 * arrow keys, and a `select` has no popup. Use `pick` or `choose` to change
 * them, `Play`'s own `fire` for any other event, or `QtTest` to test the real
 * widgets.
 *
 * Provide `TestHost.layer()` and the Layers the component needs. Provide
 * `TestQtEvents.layer` too to fire window events from the test or to see and
 * answer what Commands asked of the host; without it each play makes its own.
 *
 * **Example** (Adding a task with Enter)
 *
 * ```ts import.meta.vitest
 * import { UiSchema } from "effect/ui"
 * import { Locator, TestHost } from "effect/ui/testing"
 * import { Qt } from "@jpowersdev/effect-ui-qt"
 * import { QtPlay } from "@jpowersdev/effect-ui-qt/testing"
 * import { Effect, Schema } from "effect"
 *
 * const Msg = UiSchema.TaggedEnum({ Edited: { value: Schema.String }, Added: {} })
 *
 * const Tasks = Qt.component({
 *   name: "Tasks",
 *   model: Schema.Struct({ draft: Schema.String, tasks: Schema.Array(Schema.String) }),
 *   message: Msg
 * }).make({
 *   init: () => ({ draft: "", tasks: [] }),
 *   update: {
 *     Edited: ($, { value }) => $.evolve({ draft: value }),
 *     Added: ($) => ({ draft: "", tasks: [...$.model.tasks, $.model.draft] })
 *   },
 *   view: (h, model) =>
 *     h.view.children(
 *       h.input.value(model.draft)
 *         .on("input", ({ value }) => Msg.Edited({ value }))
 *         .on("enter", Msg.Added()),
 *       ...model.tasks.map((task) => h.text.children(task))
 *     )
 * })
 *
 * await Effect.gen(function*() {
 *   const play = yield* QtPlay.make(Tasks, {})
 *   yield* play.type("Write docs", Locator.tag("input"))
 *   yield* play.pressEnter()
 *   yield* play.expect(Locator.text("Write docs")).toExist()
 *   yield* play.expect(Locator.tag("input")).toHaveValue("")
 *   return play.root.model()?.tasks.length
 * }).pipe(Effect.scoped, Effect.provide(TestHost.layer()), Effect.runPromise) // => 1
 * ```
 *
 * @stability experimental
 * @since 0.1.0
 */
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Formatter from "effect/Formatter"
import * as Option from "effect/Option"
import * as Rec from "effect/Record"
import type * as Scope from "effect/Scope"
import type * as Component from "effect/ui/Component"
import * as Renderer from "effect/ui/Renderer"
import type * as Case from "effect/ui/testing/Case"
import * as Locator from "effect/ui/testing/Locator"
import * as Play from "effect/ui/testing/Play"
import * as TestHost from "effect/ui/testing/TestHost"
import type * as View from "effect/ui/View"
import { observe } from "../internal/heard.ts"
import * as Text from "../internal/text.ts"
import * as Qt from "../Qt.ts"
import type * as QtHost from "../QtHost.ts"
import type * as QtKeyboard from "../QtKeyboard.ts"
import * as QtSubscription from "../QtSubscription.ts"
import * as TestQtEvents from "./TestQtEvents.ts"

/**
 * Extends `Play`'s assertions with field values, checked state, selection and
 * focus.
 *
 * **Details**
 *
 * Each matcher settles, then checks the one element the locator matches. It
 * fails when the locator matches no element or several.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface Expect extends Play.Expect {
  /**
   * Asserts the element's `value`: an `input` or `textarea`'s text, or a
   * `slider`, `spinBox` or `dateInput`'s value, as the view set it or a step
   * changed it.
   */
  toHaveValue(value: string | number): Effect.Effect<void, Play.StepError>
  /** Asserts that a `checkbox` or `radio` is checked, or isn't with `false`. */
  toBeChecked(checked?: boolean): Effect.Effect<void, Play.StepError>
  /** Asserts the selected index of a `select`, `list` or `tabs`, `0` when none was set. */
  toHaveSelectedIndex(index: number): Effect.Effect<void, Play.StepError>
  /** Asserts that the element has focus, or hasn't with `false`. */
  toBeFocused(focused?: boolean): Effect.Effect<void, Play.StepError>
}

/**
 * The fields of a key that `pressKey` sends, besides its name.
 *
 * **Details**
 *
 * Each modifier and `repeat` defaults to `false`, and `text` to the key itself
 * when it is a single character. `editable` defaults to whether an `input` or
 * `textarea` has focus.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export type KeyDetails = Partial<Omit<Qt.KeyPayload, "key">>

/**
 * A `Play` cursor with Qt's interactions and matchers on `TestHost`.
 *
 * **Details**
 *
 * Each step settles, acts, then settles again, as `Play`'s steps do. A step
 * throws when its locator matches no element or several, or when the element
 * can't take the step, such as `choose` on anything but a `select`. A string
 * target means `Locator.text(target)`.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface QtPlay<Model, Msg, Events, Props = never> extends Play.Play<Model, Msg, Events, Props> {
  /**
   * Clicks an element, focusing it first if it can take focus. A `checkbox`
   * or `radio` toggles and sends `change`, an `action` sends `triggered`, an
   * element with only a `click` handler gets a left `click`, and anything
   * else sends `clicked`.
   */
  click(target: string | Locator.Locator): Effect.Effect<void, Play.StepError>
  /**
   * Types `text` at the end of a field, one `input` per character, settling
   * after each. Types into the focused field unless `target` names one, which
   * it focuses. Throws when nothing has focus or the field isn't an `input`
   * or `textarea`.
   */
  type(text: string, target?: Locator.Locator): Effect.Effect<void, Play.StepError>
  /** Replaces a field's text with one `input`, as a paste over a selection does. */
  fill(target: Locator.Locator, text: string): Effect.Effect<void, Play.StepError>
  /** Presses Return in the focused `input`, which sends its `enter`. */
  // oxlint-disable-next-line effecttsgo/lazy-effect -- a step, called like every other step on the cursor (as effect/ui's own `expectIgnored()`)
  pressEnter(): Effect.Effect<void, Play.StepError>
  /**
   * Presses `key`, named as `QtKeyboard` names keys, such as `"a"`,
   * `"escape"` or `"f5"`. Sends `keydown` to the innermost element with a
   * handler, from the focused one up, then, unless a handler prevented it, to
   * the window's `QtSubscription.onKeyPress`. A character typed into a field
   * stops at the field.
   */
  pressKey(key: QtKeyboard.KeyName, details?: KeyDetails): Effect.Effect<void, Play.StepError>
  /**
   * Activates a `QtSubscription.shortcuts` key sequence such as `"Ctrl+Q"`.
   * As in Qt, a sequence two shortcuts listen for activates neither.
   */
  shortcut(keys: string): Effect.Effect<void, Play.StepError>
  /** Chooses the item at `index` in a `select`, which sends `change`. Throws when `index` is out of range. */
  choose(target: Locator.Locator, index: number): Effect.Effect<void, Play.StepError>
  /** Moves a `slider` or sets a `spinBox` to `value`, which sends `change`. */
  slide(target: Locator.Locator, value: number): Effect.Effect<void, Play.StepError>
  /** Sets a `dateInput` to `value`, as `"YYYY-MM-DD"`, which sends `change`. */
  setDate(target: Locator.Locator, value: string): Effect.Effect<void, Play.StepError>
  /**
   * Selects a `list` item or `tabs` page by index, a `table` row by index, or
   * a `tree` node by id, which sends `change`.
   */
  pick(target: Locator.Locator, at: number | string): Effect.Effect<void, Play.StepError>
  /**
   * Activates a `list` item, `table` row or `tree` node, as a double-click or
   * Enter does, which sends `activate`.
   */
  activate(target: Locator.Locator, at: number | string): Effect.Effect<void, Play.StepError>
  /**
   * Clicks a menu `action`, which sends `triggered` and toggles a checkable
   * one. A string names the first action labelled exactly that.
   */
  trigger(target: string | Locator.Locator): Effect.Effect<void, Play.StepError>
  /**
   * Drops files or text on an element: sends `dragenter`, settling if a
   * handler took it, then `drop`.
   */
  drop(
    target: Locator.Locator,
    data: { readonly paths?: ReadonlyArray<string>; readonly text?: string }
  ): Effect.Effect<void, Play.StepError>
  /** Closes a `window` element as its close button does, which sends its `close`. */
  closeWindow(target: Locator.Locator): Effect.Effect<void, Play.StepError>
  /** Asks to close the main window, as its close button does, through `QtSubscription.onCloseRequested`. */
  // oxlint-disable-next-line effecttsgo/lazy-effect -- a step, called like every other step on the cursor (as effect/ui's own `expectIgnored()`)
  requestClose(): Effect.Effect<void, Play.StepError>
  /** Resizes the main window, which the window's `resize` listeners hear. */
  resize(width: number, height: number): Effect.Effect<void, Play.StepError>
  /** Asserts on the elements `locator` matches, once the tree has settled. */
  expect(locator: Locator.Locator): Expect
}

const focusableTags: ReadonlySet<string> = new Set([
  "input",
  "textarea",
  "button",
  "checkbox",
  "radio",
  "select",
  "slider",
  "spinBox",
  "dateInput",
  "list",
  "table",
  "tree",
  "tabs",
  "scrollView"
])

const fields: ReadonlySet<string> = new Set(["input", "textarea"])

const isAttached = (element: TestHost.TestElement): boolean => {
  let at = element
  while (at.parent !== undefined) at = at.parent
  return at.tag === "#root"
}

const describe = (element: { readonly tag?: string | undefined }): string => `<${element.tag}>`

type Send = (element: TestHost.TestElement, event: string) => void

const direct: Send = (element, event) => {
  if (Rec.has(element.handlers, event)) element.dispatch?.(event, element.handlers[event]!, {})
}

/** Qt's focus, kept for the test tree. */
class Focus {
  private current: TestHost.TestElement | undefined
  readonly pending = new Map<TestHost.TestElement, boolean>()

  get(): TestHost.TestElement | undefined {
    if (this.current !== undefined && !isAttached(this.current)) this.current = undefined
    return this.current
  }
  focus(element: TestHost.TestElement, send: Send = direct): boolean {
    const previous = this.get()
    if (previous === element || !focusableTags.has(element.tag) || !isAttached(element)) return false
    this.current = element
    if (previous !== undefined) send(previous, "blur")
    send(element, "focus")
    return true
  }
  blur(element: TestHost.TestElement, send: Send = direct): void {
    if (this.get() !== element) return
    this.current = undefined
    send(element, "blur")
  }
  commit(): void {
    for (const [element, focused] of this.pending) if (!focused) this.blur(element)
    for (const [element, focused] of this.pending) if (focused) this.focus(element)
    this.pending.clear()
  }
}

const qtHost = (base: Renderer.Host<TestHost.TestNode>, focus: Focus): Renderer.Host<TestHost.TestNode> => ({
  ...base,
  controlled: new Set([...base.controlled, "selectedIndex", "selectedRow", "selectedId", "focused"]),
  setProp(node, name, value) {
    if (name === "focused") focus.pending.set(node as TestHost.TestElement, Boolean(value))
    base.setProp(node, name, value)
  },
  visible(node) {
    let at: TestHost.TestNode | undefined = node
    while (at !== undefined) {
      if (at._tag === "Element") {
        if (at.props.visible === false) return false
        const parent: TestHost.TestElement | undefined = at.parent
        if (parent !== undefined && parent.tag === "tabs" && at.tag === "tab") {
          let index = 0
          for (const sibling of parent.children) {
            if (sibling === at) break
            if (sibling._tag === "Element" && sibling.tag === "tab") index++
          }
          if (Number(parent.props.selectedIndex ?? 0) !== index) return false
        }
      }
      at = at.parent
    }
    return base.visible?.(node) ?? true
  },
  commit() {
    base.commit?.()
    focus.commit()
  }
})

interface Run {
  readonly events: TestQtEvents.TestQtEvents
  readonly focus: Focus
}

class RunService extends Context.Service<RunService, Run>()("@jpowersdev/effect-ui-qt/testing/QtPlay/RunService") {}

const one = (check: (node: Locator.Node) => string | undefined): Play.Matcher => (nodes) =>
  nodes.length === 1 ? check(nodes[0]!) : `${nodes.length} elements match`

const steps = (driver: Play.Driver, { events, focus }: Run) => {
  const keyPayload = (key: QtKeyboard.KeyName, details?: KeyDetails): Qt.KeyPayload => {
    const focused = focus.get()
    return TestQtEvents.keyPayload(key, {
      ...details,
      editable: details?.editable ?? (focused !== undefined && fields.has(focused.tag))
    })
  }

  const field = (action: Play.Action, step: string, target: Locator.Locator | undefined): TestHost.TestElement => {
    const element = target === undefined ? focus.get() : action.find(target)
    if (element === undefined) {
      throw new Error(`QtPlay.${step}: nothing has focus: click it, or render it with focused(true)`)
    }
    if (!fields.has(element.tag)) {
      throw new Error(`QtPlay.${step}: ${describe(element)} isn't an input or textarea`)
    }
    return element
  }

  const edit = (action: Play.Action, element: TestHost.TestElement, value: string): void => {
    element.props.value = value
    action.send(element, "input", { value })
  }

  // The controlled prop and payload for an item of a list, table, tree or tabs.
  const itemOf = (
    element: TestHost.TestElement,
    at: number | string,
    step: string
  ): readonly [string, object] => {
    switch (element.tag) {
      case "list":
      case "tabs":
        return ["selectedIndex", { index: at }]
      case "table":
        return ["selectedRow", { row: at }]
      case "tree":
        return ["selectedId", { id: at }]
      default:
        throw new Error(`QtPlay.${step}: ${describe(element)} isn't a list, table, tree or tabs`)
    }
  }

  const needTag = (element: TestHost.TestElement, tag: string, step: string): void => {
    if (element.tag !== tag) throw new Error(`QtPlay.${step}: ${describe(element)} isn't a <${tag}>`)
  }

  const global = (action: Play.Action, fire: () => boolean): boolean => {
    const [prevented, heard] = observe(fire)
    if (heard.heard) action.heard(heard.handled)
    return prevented
  }

  return {
    click: (target: string | Locator.Locator) =>
      driver.step("click", function*(action) {
        const element = action.find(typeof target === "string" ? Locator.text(target) : target)
        if (focus.focus(element, (el, event) => action.send(el, event, {}))) {
          action.heard(true)
          yield
        }
        if (element.tag === "checkbox" || element.tag === "radio") {
          const checked = element.props.checked !== true
          element.props.checked = checked
          action.send(element, "change", { checked })
        } else if (element.tag === "action") {
          const checked = element.props.checkable === true ? element.props.checked !== true : false
          if (element.props.checkable === true) element.props.checked = checked
          action.send(element, "triggered", { checked })
        } else if (!Rec.has(element.handlers, "clicked") && Rec.has(element.handlers, "click")) {
          action.send(element, "click", {
            x: 0,
            y: 0,
            button: "left",
            ctrl: false,
            shift: false,
            alt: false,
            meta: false
          })
        } else {
          action.send(element, "clicked", { checked: false })
        }
      }),
    type: (text: string, target?: Locator.Locator) =>
      driver.step("type", function*(action) {
        const element = field(action, "type", target)
        if (target !== undefined && focus.focus(element, (el, event) => action.send(el, event, {}))) yield
        for (const ch of text) {
          const value = Text.text(element.props.value) + ch
          edit(action, element, value)
          yield
        }
      }),
    fill: (target: Locator.Locator, text: string) =>
      driver.step("fill", (action) => {
        edit(action, field(action, "fill", target), text)
      }),
    pressEnter: () =>
      driver.step("pressEnter", (action) => {
        const element = field(action, "pressEnter", undefined)
        if (element.tag !== "input") throw new Error(`QtPlay.pressEnter: ${describe(element)} isn't an <input>`)
        action.send(element, "enter", { value: Text.text(element.props.value) })
      }),
    pressKey: (key: QtKeyboard.KeyName, details?: KeyDetails) =>
      driver.step("pressKey", (action) => {
        const payload = keyPayload(key, details)
        let target: TestHost.TestElement | undefined
        for (let at = focus.get(); at !== undefined; at = at.parent) {
          if (Rec.has(at.handlers, "keydown")) {
            target = at
            break
          }
        }
        const sent = target === undefined ? undefined : action.send(target, "keydown", payload)
        if (sent?.prevented === true) return
        // A text field consumes what it types; the rest reaches the window.
        if (payload.editable && payload.text !== "" && !payload.ctrl && !payload.alt && !payload.meta) return
        global(action, () => events.pressKey(key, payload))
      }),
    shortcut: (keys: string) =>
      driver.step("shortcut", (action) => {
        global(action, () => events.pressShortcut(keys))
      }),
    choose: (target: Locator.Locator, index: number) =>
      driver.step("choose", (action) => {
        const element = action.find(target)
        needTag(element, "select", "choose")
        const options = (element.props.options as ReadonlyArray<string> | undefined) ?? []
        if (index < 0 || index >= options.length) {
          throw new Error(`QtPlay.choose: index ${index} is outside its ${options.length} options`)
        }
        element.props.selectedIndex = index
        action.send(element, "change", { index, text: options[index] })
      }),
    slide: (target: Locator.Locator, value: number) =>
      driver.step("slide", (action) => {
        const element = action.find(target)
        if (element.tag !== "spinBox") needTag(element, "slider", "slide")
        element.props.value = value
        action.send(element, "change", { value })
      }),
    setDate: (target: Locator.Locator, value: string) =>
      driver.step("setDate", (action) => {
        const element = action.find(target)
        needTag(element, "dateInput", "setDate")
        element.props.value = value
        action.send(element, "change", { value })
      }),
    pick: (target: Locator.Locator, at: number | string) =>
      driver.step("pick", (action) => {
        const element = action.find(target)
        const [prop, payload] = itemOf(element, at, "pick")
        element.props[prop] = at
        action.send(element, "change", payload)
      }),
    activate: (target: Locator.Locator, at: number | string) =>
      driver.step("activate", (action) => {
        const element = action.find(target)
        if (element.tag === "tabs") throw new Error("QtPlay.activate: <tabs> has no activate event; use pick")
        const [, payload] = itemOf(element, at, "activate")
        action.send(element, "activate", payload)
      }),
    trigger: (target: string | Locator.Locator) =>
      driver.step("trigger", (action) => {
        // By label: the first action with exactly that text, as an app often
        // offers one in a menu and again in a context menu.
        const locator = typeof target === "string"
          ? Locator.and(Locator.tag("action"), Locator.text(target, { exact: true }))
          : target
        const first = typeof target === "string" ? driver.root.all(locator)[0] : undefined
        const element = first?._tag === "Element" ? first : action.find(locator)
        needTag(element, "action", "trigger")
        const checked = element.props.checkable === true ? element.props.checked !== true : false
        if (element.props.checkable === true) element.props.checked = checked
        action.send(element, "triggered", { checked })
      }),
    drop: (target: Locator.Locator, data: { readonly paths?: ReadonlyArray<string>; readonly text?: string }) =>
      driver.step("drop", function*(action) {
        const element = action.find(target)
        if (action.send(element, "dragenter", { x: 0, y: 0 })?.handled === true) yield
        action.send(element, "drop", { x: 0, y: 0, paths: data.paths ?? [], text: data.text ?? "" })
      }),
    closeWindow: (target: Locator.Locator) =>
      driver.step("closeWindow", (action) => {
        const element = action.find(target)
        needTag(element, "window", "closeWindow")
        action.send(element, "close", {})
      }),
    requestClose: () =>
      driver.step("requestClose", (action) => {
        global(action, () => events.requestClose())
      }),
    resize: (width: number, height: number) =>
      driver.step("resize", (action) => {
        global(action, () => events.fire("resize", { width, height }))
      }),
    expect: (locator: Locator.Locator) =>
      driver.expect(locator, {
        toHaveValue: (expected: string | number) =>
          one((node) => {
            const value = node.props?.value
            return value === expected ? undefined : `its value is ${Formatter.formatJson(value)}`
          }),
        toBeChecked: (expected = true) =>
          one((node) =>
            (node.props?.checked === true) === expected ? undefined : `its checked is ${String(node.props?.checked)}`
          ),
        toHaveSelectedIndex: (expected: number) =>
          one((node) => {
            const index = node.props?.selectedIndex ?? 0
            return index === expected ? undefined : `its selected index is ${Text.text(index)}`
          }),
        toBeFocused: (expected = true) =>
          one((node) => {
            const focused = focus.get()
            if ((focused === node) === expected) return undefined
            return focused === undefined
              ? "nothing has focus"
              : focused === node
              ? "it has focus"
              : `${describe(focused)} has focus`
          })
      })
  }
}

const start = (start: Play.Start, caller: Function) =>
  // oxlint-disable-next-line effecttsgo/any-unknown-in-error-context -- effect/ui's Play.Start has `any` requirements; make and fromCase declare the real ones
  Play.custom({
    module: "QtPlay",
    caller,
    start,
    steps: (driver) => RunService.pipe(Effect.map((run) => steps(driver, run))),
    around: Effect.fnUntraced(function*<A, R>(run: Effect.Effect<A, Play.StepError, R>) {
      const { host } = yield* TestHost.TestHost
      const upstream = yield* QtSubscription.GlobalEvents
      const sharedEvents = yield* Effect.serviceOption(TestQtEvents.TestQtEvents)
      const shared = Option.getOrUndefined(sharedEvents)
      const providedHost = yield* Effect.serviceOption(Qt.Host)
      const recorder = Option.getOrElse(providedHost, () => TestQtEvents.makeHostRecorder())
      const own = shared === undefined ? TestQtEvents.make() : undefined
      const state: Run = { events: own ?? shared!, focus: new Focus() }
      // With `TestQtEvents.layer` its events are the global ones; otherwise a
      // listener hears both, so events a test fires upstream still arrive.
      const source: QtSubscription.GlobalEvents = own === undefined ? upstream : {
        listen: (event, listener) => {
          const offUpstream = upstream.listen(event, listener)
          const offOwn = own.listen(event, listener)
          return () => {
            offOwn()
            offUpstream()
          }
        },
        shortcut: (keys, listener) => {
          const offUpstream = upstream.shortcut(keys, listener)
          const offOwn = own.shortcut(keys, listener)
          return () => {
            offOwn()
            offUpstream()
          }
        }
      }
      return yield* run.pipe(
        Effect.provideService(RunService, state),
        Effect.provideService(Renderer.Renderer, { host: qtHost(host, state.focus) }),
        Effect.provideService(QtSubscription.GlobalEvents, source),
        Effect.provideService(Qt.Host, {
          ...recorder,
          focus: (node) => {
            state.focus.focus(node as unknown as TestHost.TestElement)
            recorder.focus(node)
          },
          blur: (node) => {
            state.focus.blur(node as unknown as TestHost.TestElement)
            recorder.blur(node)
          }
        })
      )
    })
  })

/**
 * Mounts `component` on `TestHost` with `props`, settles, and returns a
 * {@link QtPlay} cursor over it, for the life of the current Scope.
 *
 * **Details**
 *
 * It takes what `Play.make` takes and runs the same end check when the scope
 * closes. It provides the window's events and `Qt.Host` itself, reusing
 * `TestQtEvents.layer`'s when the test provides it, so the test can fire
 * window events and answer dialogs.
 *
 * @see {@link fromCase} to start from a `Case`.
 * @stability experimental
 * @category constructors
 * @since 0.1.0
 */
export const make = <Name extends string, Props, Model, Msg, Events, R, V extends View.Elements, RP = never>(
  component: Component.Members<Name, Props, Model, Msg, Events, R, V, any> & QtHost.QtRoot<V>,
  props: Component.PropsInput<Props, never, RP>
): Effect.Effect<
  QtPlay<Model, Msg, Events, Props>,
  Play.StepError,
  Exclude<R | RP, Qt.Host> | TestHost.TestHost | Scope.Scope
> => start({ component, props }, make) as any

/**
 * Mounts a `Case` on `TestHost`, sends its messages, settles, and returns a
 * {@link QtPlay} cursor over it, as `Play.fromCase` does.
 *
 * @see {@link make} to mount a component with props.
 * @stability experimental
 * @category constructors
 * @since 0.1.0
 */
export const fromCase = <C extends Case.AnyComponent, R>(
  c: Case.Case<C, R>
): Effect.Effect<
  QtPlay<Component.Model<C>, Component.Message<C>, Component.Events<C>>,
  Play.StepError,
  Exclude<R, Qt.Host> | TestHost.TestHost | Scope.Scope
> => start(c, fromCase) as any
