/**
 * Interaction tests for Qt components on `@effect/ui`'s `TestHost`: steps
 * that act as a user does (click, type, choose, slide, press keys and
 * shortcuts, close the window) and settle on their own. No Qt is loaded.
 *
 * **Example**
 *
 * ```ts
 * it.effect("adds a task", () =>
 *   Effect.gen(function*() {
 *     const play = yield* QtPlay.make(Tasks, {})
 *     yield* play.type("Write tests", Locator.tag("input"))
 *     yield* play.pressEnter()
 *     yield* play.expect(Locator.text("Write tests")).toExist()
 *   }).pipe(Effect.provide(TestHost.layer())))
 * ```
 *
 * @stability experimental
 * @since 0.0.0
 */
import type * as Component from "@effect/ui/Component"
import * as Renderer from "@effect/ui/Renderer"
import type * as Case from "@effect/ui/testing/Case"
import * as Locator from "@effect/ui/testing/Locator"
import * as Play from "@effect/ui/testing/Play"
import * as TestHost from "@effect/ui/testing/TestHost"
import type * as View from "@effect/ui/View"
import * as Context from "effect/Context"
import * as Effect from "effect/Effect"
import * as Option from "effect/Option"
import type * as Scope from "effect/Scope"
import { observe } from "../internal/heard.ts"
import * as Qt from "../Qt.ts"
import type * as QtHost from "../QtHost.ts"
import * as QtSubscription from "../QtSubscription.ts"
import * as TestQtEvents from "./TestQtEvents.ts"

/** Matchers Qt widgets add to `play.expect(...)`. */
export interface Expect extends Play.Expect {
  /** An `input` or `textarea`'s text, or a `slider`'s value. */
  toHaveValue(value: string | number): Effect.Effect<void, Play.StepError>
  toBeChecked(checked?: boolean): Effect.Effect<void, Play.StepError>
  toHaveSelectedIndex(index: number): Effect.Effect<void, Play.StepError>
  toBeFocused(focused?: boolean): Effect.Effect<void, Play.StepError>
}

export type KeyDetails = Partial<Omit<Qt.KeyPayload, "key">>

export interface QtPlay<Model, Msg, Events, Props = never> extends Play.Play<Model, Msg, Events, Props> {
  /** Clicks a button (`clicked`) or toggles a checkbox (`change`), focusing it. */
  click(target: string | Locator.Locator): Effect.Effect<void, Play.StepError>
  /** Types at the end of a field, the focused one by default, one `input` per character. */
  type(text: string, target?: Locator.Locator): Effect.Effect<void, Play.StepError>
  /** Replaces a field's text in one `input`, as a paste over a selection does. */
  fill(target: Locator.Locator, text: string): Effect.Effect<void, Play.StepError>
  /** Return in the focused `input` (`enter`). */
  pressEnter(): Effect.Effect<void, Play.StepError>
  /**
   * A key: `keydown` on the innermost element with a handler from the focused
   * one up, then, unless prevented, the window's `QtSubscription.onKeyPress`.
   */
  pressKey(key: string, details?: KeyDetails): Effect.Effect<void, Play.StepError>
  /** Activates a `QtSubscription.shortcuts` key sequence such as `"Ctrl+Q"`. */
  shortcut(keys: string): Effect.Effect<void, Play.StepError>
  /** Chooses a `select` item (`change`). */
  choose(target: Locator.Locator, index: number): Effect.Effect<void, Play.StepError>
  /** Moves a `slider` or sets a `spinBox` (`change`). */
  slide(target: Locator.Locator, value: number): Effect.Effect<void, Play.StepError>
  /** Sets a `dateInput` (`change`), as `"YYYY-MM-DD"`. */
  setDate(target: Locator.Locator, value: string): Effect.Effect<void, Play.StepError>
  /**
   * Selects a `list` item or `tabs` page by index, a `table` row, or a `tree`
   * node by id (`change`).
   */
  pick(target: Locator.Locator, at: number | string): Effect.Effect<void, Play.StepError>
  /** Activates (double-click, Enter) a `list` item, `table` row or `tree` node (`activate`). */
  activate(target: Locator.Locator, at: number | string): Effect.Effect<void, Play.StepError>
  /** Clicks a menu `action`, by its exact label (the first such) or a locator (`triggered`). */
  trigger(target: string | Locator.Locator): Effect.Effect<void, Play.StepError>
  /** Drops files or text on an element (`dragenter`, then `drop`). */
  drop(
    target: Locator.Locator,
    data: { readonly paths?: ReadonlyArray<string>; readonly text?: string }
  ): Effect.Effect<void, Play.StepError>
  /** Asks a `window` element to close (its `close`). */
  closeWindow(target: Locator.Locator): Effect.Effect<void, Play.StepError>
  /** The user asks to close the window (`QtSubscription.onCloseRequested`). */
  requestClose(): Effect.Effect<void, Play.StepError>
  resize(width: number, height: number): Effect.Effect<void, Play.StepError>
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
  if (Object.hasOwn(element.handlers, event)) element.dispatch?.(event, element.handlers[event]!, {})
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
  commit() {
    base.commit?.()
    focus.commit()
  }
})

interface Run {
  readonly events: TestQtEvents.TestQtEvents
  readonly focus: Focus
}

class RunService extends Context.Service<RunService, Run>()("@jpowersdev/effect-ui-qt/testing/QtPlay/Run") {}

const one = (check: (node: Locator.Node) => string | undefined): Play.Matcher => (nodes) =>
  nodes.length === 1 ? check(nodes[0]!) : `${nodes.length} elements match`

const steps = (driver: Play.Driver, { events, focus }: Run) => {
  const keyPayload = (key: string, details?: KeyDetails): Qt.KeyPayload => {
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
          action.send(element, "triggered", { checked: false })
        } else if (!Object.hasOwn(element.handlers, "clicked") && Object.hasOwn(element.handlers, "click")) {
          action.send(element, "click", { x: 0, y: 0, button: "left", ctrl: false, shift: false, alt: false, meta: false })
        } else {
          action.send(element, "clicked", { checked: false })
        }
      }),
    type: (text: string, target?: Locator.Locator) =>
      driver.step("type", function*(action) {
        const element = field(action, "type", target)
        if (target !== undefined && focus.focus(element, (el, event) => action.send(el, event, {}))) yield
        for (const ch of text) {
          const value = String(element.props.value ?? "") + ch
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
        action.send(element, "enter", { value: String(element.props.value ?? "") })
      }),
    pressKey: (key: string, details?: KeyDetails) =>
      driver.step("pressKey", (action) => {
        const payload = keyPayload(key, details)
        let target: TestHost.TestElement | undefined
        for (let at = focus.get(); at !== undefined; at = at.parent) {
          if (Object.hasOwn(at.handlers, "keydown")) {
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
            return value === expected ? undefined : `its value is ${JSON.stringify(value)}`
          }),
        toBeChecked: (expected = true) =>
          one((node) => (node.props?.checked === true) === expected ? undefined : `its checked is ${node.props?.checked}`),
        toHaveSelectedIndex: (expected: number) =>
          one((node) => {
            const index = node.props?.selectedIndex ?? 0
            return index === expected ? undefined : `its selected index is ${index}`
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
  Play.custom({
    module: "QtPlay",
    caller,
    start,
    steps: (driver) => Effect.map(Effect.service(RunService), (run) => steps(driver, run)),
    around: Effect.fnUntraced(function*<A, R>(run: Effect.Effect<A, Play.StepError, R>) {
      const { host } = yield* TestHost.TestHost
      const upstream = yield* QtSubscription.GlobalEvents
      const shared = Option.getOrUndefined(yield* Effect.serviceOption(TestQtEvents.TestQtEvents))
      const recorder = Option.getOrElse(yield* Effect.serviceOption(Qt.Host), () => TestQtEvents.makeHostRecorder())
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

/** Mounts `component` on the `TestHost` for a play. */
export const make = <Name extends string, Props, Model, Msg, Events, R, V extends View.Elements, RP = never>(
  component: Component.Members<Name, Props, Model, Msg, Events, R, V, any> & QtHost.QtRoot<V>,
  props: Component.PropsInput<Props, never, RP>
): Effect.Effect<
  QtPlay<Model, Msg, Events, Props>,
  Play.StepError,
  Exclude<R | RP, Qt.Host> | TestHost.TestHost | Scope.Scope
> => start({ component, props }, make) as any

/** Starts a play from a `Case`. */
export const fromCase = <C extends Case.AnyComponent, R>(
  c: Case.Case<C, R>
): Effect.Effect<
  QtPlay<Component.Model<C>, Component.Message<C>, Component.Events<C>>,
  Play.StepError,
  Exclude<R, Qt.Host> | TestHost.TestHost | Scope.Scope
> => start(c, fromCase) as any
