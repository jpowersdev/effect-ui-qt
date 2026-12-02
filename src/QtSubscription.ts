/**
 * Window and application Subscriptions for the Qt host: key presses no widget
 * consumed, resizes, close requests the app can refuse, activation changes
 * and Qt-native shortcuts.
 *
 * @stability experimental
 * @since 0.0.0
 */
import * as Subscription from "@effect/ui/Subscription"
import type * as View from "@effect/ui/View"
import * as Cause from "effect/Cause"
import * as Context from "effect/Context"
import { hear } from "./internal/heard.ts"
import type * as Qt from "./Qt.ts"

/** Payload for `resize`: the window content's new size. */
export interface ResizePayload {
  readonly width: number
  readonly height: number
}

/** Payload for `close`: the user asked to close the window. */
export interface ClosePayload {}

/** Payload for `activation`: whether the window became the active one. */
export interface ActivationPayload {
  readonly active: boolean
}

/** Window events by name. */
export interface WindowEvents {
  readonly keypress: Qt.KeyPayload
  readonly resize: ResizePayload
  readonly close: ClosePayload
  readonly activation: ActivationPayload
}

/** A payload as listeners see it, with whether an earlier one prevented it. */
export type GlobalPayload<P> = P & { readonly defaultPrevented: boolean }

/**
 * The window's event sources. Provided by `QtHost` for its window and by
 * `TestQtEvents` in tests; the default hears nothing.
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
  options?: View.EventOptions | undefined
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
 * Keys that reached the window because the focused widget didn't consume
 * them. A text field keeps the keys it types, so a plain letter arrives here
 * only when no field has focus; `payload.editable` tells which.
 */
export const onKeyPress = <Msg>(
  handler: View.Handler<Msg, GlobalPayload<Qt.KeyPayload>>,
  options?: View.EventOptions | undefined
): Subscription.Subscription<Msg> => listenFor("keypress", handler, options)

/** The window's content was resized. */
export const onResize = <Msg>(
  handler: View.Handler<Msg, GlobalPayload<ResizePayload>>
): Subscription.Subscription<Msg> => listenFor("resize", handler)

/** The window became active or inactive. */
export const onActivationChange = <Msg>(
  handler: View.Handler<Msg, GlobalPayload<ActivationPayload>>
): Subscription.Subscription<Msg> => listenFor("activation", handler)

/**
 * The user asked to close the window: its close button, Alt+F4, or the
 * desktop. The handler's message is sent and, by default, the window stays
 * open: return `undefined` to let it close. `QtCommand.quit()` closes it
 * without asking.
 *
 * **Example** (Refusing to close with unsaved changes)
 *
 * ```ts
 * subscriptions: (model) => [
 *   QtSubscription.onCloseRequested(() => model.dirty ? Msg.AskedToClose() : undefined)
 * ]
 * ```
 */
export const onCloseRequested = <Msg>(
  handler: View.Handler<Msg, GlobalPayload<ClosePayload>>,
  options?: View.EventOptions | undefined
): Subscription.Subscription<Msg> =>
  listenFor("close", handler, { ...options, preventDefault: options?.preventDefault ?? true })

/** A row of {@link shortcuts}. */
export interface Shortcut<Msg> {
  /**
   * A Qt key sequence: `"Ctrl+Q"`, `"Ctrl+Shift+P"`, `"F5"`, `"Esc"`. Qt shows
   * `Ctrl` as `⌘` on macOS.
   */
  readonly keys: string
  readonly message: Msg
}

/**
 * Window shortcuts through Qt's shortcut system (`QShortcut`), active while
 * the window is. Qt resolves them against widgets, so `Ctrl+A` in a focused
 * text field still selects all, and a key sequence two rows share fires
 * neither.
 */
export const shortcuts = <const Rows extends ReadonlyArray<Shortcut<unknown>>>(
  table: Rows
): Subscription.Subscription<Rows[number]["message"]> =>
  Subscription.direct<Rows, Rows[number]["message"]>(
    "@jpowersdev/effect-ui-qt/shortcuts",
    table.map((row) => row.keys),
    table,
    (context, { emit, enter, fail }) => {
      const events = Context.get(context, GlobalEvents)
      const offs = table.map(({ keys }) =>
        events.shortcut(keys, () =>
          enter((latest) => {
            try {
              const row = latest.find((r) => r.keys === keys)
              hear(row !== undefined)
              if (row !== undefined) emit(row.message)
            } catch (error) {
              fail(Cause.die(error))
            }
          }))
      )
      return () => {
        for (const off of offs) off()
      }
    }
  )
