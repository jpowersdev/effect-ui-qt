/**
 * Window Subscriptions for the Qt host: `onKeyPress`, `onResize`,
 * `onActivationChange`, `onCloseRequested` and `shortcuts`.
 *
 * Backed by the `GlobalEvents` `Context.Reference`, which `QtHost` provides
 * for its window and `TestQtEvents.layer` fakes in tests. Handlers run
 * synchronously in the Qt event, so `preventDefault` takes effect before Qt
 * goes on with it: a refused close keeps the window open.
 *
 * Key presses skip a component the window doesn't show, such as a bound child
 * the view leaves out, so it can't prevent their default either.
 *
 * @stability experimental
 * @since 0.1.0
 */
import * as Arr from "effect/Array"
import * as Cause from "effect/Cause"
import * as Context from "effect/Context"
import * as Option from "effect/Option"
import * as Subscription from "effect/ui/Subscription"
import type * as View from "effect/ui/View"
import { hear } from "./internal/heard.ts"
import type * as Qt from "./Qt.ts"

/**
 * Payload for {@link onResize}: the window's new size, in pixels.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface ResizePayload {
  readonly width: number
  readonly height: number
}

/**
 * Payload for {@link onCloseRequested}: the user asked to close the window.
 *
 * @stability experimental
 * @category events
 * @since 0.2.0
 */
export interface CloseRequestPayload {}

/**
 * Payload for {@link onActivationChange}: whether the window became the
 * active one.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface ActivationPayload {
  readonly active: boolean
}

/**
 * Global window events available through `QtSubscription`, by name.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export interface WindowEvents {
  readonly keypress: Qt.KeyPayload
  readonly resize: ResizePayload
  readonly close: CloseRequestPayload
  readonly activation: ActivationPayload
}

/**
 * A window event payload augmented with whether an earlier listener already
 * prevented the event's default.
 *
 * @stability experimental
 * @category events
 * @since 0.1.0
 */
export type GlobalPayload<P> = P & { readonly defaultPrevented: boolean }

/**
 * The source of window events and shortcuts read by `QtSubscription`.
 * `QtHost` provides one for its window and `TestQtEvents.layer` a fake one.
 *
 * @stability experimental
 * @category services
 * @since 0.1.0
 */
export interface GlobalEvents {
  readonly listen: <K extends keyof WindowEvents>(
    event: K,
    listener: (payload: GlobalPayload<WindowEvents[K]>, preventDefault: () => void) => void
  ) => () => void
  /** Activates `listener` on a Qt key sequence such as `"Ctrl+Q"`. */
  readonly shortcut: (keys: string, listener: () => void) => () => void
}

const silent: GlobalEvents = { listen: () => () => {}, shortcut: () => () => {} }

/**
 * The {@link GlobalEvents} reference. Defaults to a silent source that never
 * fires, so the Subscriptions hear nothing outside `QtHost` and the test
 * layers.
 *
 * @stability experimental
 * @category references
 * @since 0.1.0
 */
export const GlobalEvents: Context.Reference<GlobalEvents> = Context.Reference<GlobalEvents>(
  "@jpowersdev/effect-ui-qt/QtSubscription/GlobalEvents",
  { defaultValue: () => silent }
)

interface Declared {
  readonly handler: View.Handler<unknown, any>
  readonly preventDefault: boolean | "always" | undefined
}

const invoke = <Msg, Payload>(handler: View.Handler<Msg, Payload>, payload: Payload): Msg | undefined =>
  typeof handler === "function" ? (handler as (payload: Payload) => Msg | undefined)(payload) : handler

const listenFor = <K extends keyof WindowEvents, Msg>(
  event: K,
  handler: View.Handler<Msg, GlobalPayload<WindowEvents[K]>>,
  options?: View.EventOptions
): Subscription.Subscription<Msg> =>
  Subscription.direct<Declared, Msg>(
    "@jpowersdev/effect-ui-qt/window",
    event,
    { handler, preventDefault: options?.preventDefault },
    (context, { drawn, emit, enter, fail }) =>
      Context.get(context, GlobalEvents).listen(event, (payload, preventDefault) =>
        enter((latest) => {
          // A kept child that isn't drawn doesn't hear input.
          if (event === "keypress" && !drawn()) return
          try {
            if (latest.preventDefault === "always") preventDefault()
            const message = invoke(latest.handler, payload)
            hear(message !== undefined)
            if (message !== undefined) {
              emit(message as Msg, latest.preventDefault === true ? preventDefault : undefined)
            }
          } catch (error) {
            fail(Cause.die(error))
          }
        }))
  )

/**
 * Subscribes to key presses that reach the window because the focused widget
 * didn't consume them.
 *
 * **Details**
 *
 * A text field keeps the keys it types, so a plain letter arrives here only
 * when no field has focus. With `{ preventDefault: true }`, returning a
 * message marks the key handled so Qt doesn't pass it on; with `"always"`,
 * every key is.
 *
 * @see `QtKeyboard.match` to turn a table of key bindings into the handler.
 * @see {@link shortcuts} for key sequences Qt resolves even while a widget
 * has focus.
 *
 * @stability experimental
 * @category subscriptions
 * @since 0.1.0
 */
export const onKeyPress = <Msg>(
  handler: View.Handler<Msg, GlobalPayload<Qt.KeyPayload>>,
  options?: View.EventOptions
): Subscription.Subscription<Msg> => listenFor("keypress", handler, options)

/**
 * Subscribes to the window being resized.
 *
 * @stability experimental
 * @category subscriptions
 * @since 0.1.0
 */
export const onResize = <Msg>(
  handler: View.Handler<Msg, GlobalPayload<ResizePayload>>
): Subscription.Subscription<Msg> => listenFor("resize", handler)

/**
 * Subscribes to the window becoming active or inactive.
 *
 * @stability experimental
 * @category subscriptions
 * @since 0.1.0
 */
export const onActivationChange = <Msg>(
  handler: View.Handler<Msg, GlobalPayload<ActivationPayload>>
): Subscription.Subscription<Msg> => listenFor("activation", handler)

/**
 * Subscribes to the user asking to close the window, through its close
 * button, Alt+F4 or the desktop.
 *
 * **Details**
 *
 * `preventDefault` defaults to `true`, so when the handler returns a message
 * the message is sent and the window stays open. Return `undefined` to let it
 * close. `QtCommand.quit()` closes the window without asking.
 *
 * **Example** (Refusing to close with unsaved changes)
 *
 * ```ts
 * subscriptions: ({ model }) => [
 *   QtSubscription.onCloseRequested(() => model.dirty ? Msg.AskedToClose() : undefined)
 * ]
 * ```
 *
 * @stability experimental
 * @category subscriptions
 * @since 0.1.0
 */
export const onCloseRequested = <Msg>(
  handler: View.Handler<Msg, GlobalPayload<CloseRequestPayload>>,
  options?: View.EventOptions
): Subscription.Subscription<Msg> =>
  listenFor("close", handler, { ...options, preventDefault: options?.preventDefault ?? true })

/**
 * One row of a {@link shortcuts} table: a Qt key sequence and the message it
 * sends.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface Shortcut<Msg> {
  /**
   * A Qt key sequence: `"Ctrl+Q"`, `"Ctrl+Shift+P"`, `"F5"`, `"Esc"`. Qt shows
   * `Ctrl` as `⌘` on macOS.
   */
  readonly keys: string
  readonly message: Msg
}

/**
 * Subscribes to a table of window shortcuts through Qt's shortcut system
 * (`QShortcut`), active while the window is.
 *
 * **Gotchas**
 *
 * - Qt resolves shortcuts against widgets, so `Ctrl+A` in a focused text
 *   field still selects all.
 * - A key sequence two rows share is ambiguous to Qt and fires neither.
 *
 * **Example** (Binding application shortcuts)
 *
 * ```ts
 * subscriptions: () => [
 *   QtSubscription.shortcuts([
 *     { keys: "Ctrl+S", message: Msg.PressedSave() },
 *     { keys: "Ctrl+Q", message: Msg.PressedQuit() }
 *   ])
 * ]
 * ```
 *
 * @see {@link onKeyPress} for keys the focused widget passed on.
 *
 * @stability experimental
 * @category subscriptions
 * @since 0.1.0
 */
export const shortcuts = <const Rows extends ReadonlyArray<Shortcut<unknown>>>(
  table: Rows
): Subscription.Subscription<Rows[number]["message"]> =>
  Subscription.direct<Rows, Rows[number]["message"]>(
    "@jpowersdev/effect-ui-qt/shortcuts",
    Arr.map(table, (row) => row.keys),
    table,
    (context, { drawn, emit, enter, fail }) => {
      const events = Context.get(context, GlobalEvents)
      const offs = Arr.map(table, ({ keys }) =>
        events.shortcut(keys, () =>
          enter((latest) => {
            if (!drawn()) return
            try {
              const row = Arr.findFirst(latest, (r) => r.keys === keys)
              hear(Option.isSome(row))
              if (Option.isSome(row)) emit(row.value.message)
            } catch (error) {
              fail(Cause.die(error))
            }
          })))
      return () => {
        for (const off of offs) off()
      }
    }
  )
