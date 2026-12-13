/**
 * Key names for Qt key codes, and a pure matcher that turns a table of key
 * bindings into a handler for `keydown` or `QtSubscription.onKeyPress`.
 *
 * @stability experimental
 * @since 0.1.0
 */
import * as Arr from "effect/Array"
import * as Formatter from "effect/Formatter"
import * as Num from "effect/Number"
import * as Option from "effect/Option"
import * as Rec from "effect/Record"
import * as Str from "effect/String"
import type * as Qt from "./Qt.ts"

const named = {
  0x01000000: "escape",
  0x01000001: "tab",
  0x01000002: "backtab",
  0x01000003: "backspace",
  0x01000004: "return",
  0x01000005: "enter",
  0x01000006: "insert",
  0x01000007: "delete",
  0x01000008: "pause",
  0x01000009: "print",
  0x01000010: "home",
  0x01000011: "end",
  0x01000012: "left",
  0x01000013: "up",
  0x01000014: "right",
  0x01000015: "down",
  0x01000016: "pageup",
  0x01000017: "pagedown",
  0x01000020: "shift",
  0x01000021: "control",
  0x01000022: "meta",
  0x01000023: "alt",
  0x01000055: "menu",
  0x20: "space"
} as const

const namedByCode: Readonly<Record<number, string>> = named

/**
 * A lowercase key name accepted by {@link Binding}, {@link keyCode} and test
 * helpers: the named special keys (`"escape"`, `"return"`, `"up"`, …),
 * function keys `"f1"`–`"f35"`, or any single lowercase printable character.
 *
 * @stability experimental
 * @category models
 * @since 0.2.1
 */
export type KeyName =
  | (typeof named)[keyof typeof named]
  | `f${
    | 1
    | 2
    | 3
    | 4
    | 5
    | 6
    | 7
    | 8
    | 9
    | 10
    | 11
    | 12
    | 13
    | 14
    | 15
    | 16
    | 17
    | 18
    | 19
    | 20
    | 21
    | 22
    | 23
    | 24
    | 25
    | 26
    | 27
    | 28
    | 29
    | 30
    | 31
    | 32
    | 33
    | 34
    | 35}`
  | (string & Record<never, never>)

const F1 = 0x01000030

/**
 * Qt's keyboard modifier bits (`Qt::KeyboardModifier`), by name.
 *
 * @stability experimental
 * @category constants
 * @since 0.1.0
 */
export const Modifier = {
  shift: 0x02000000,
  ctrl: 0x04000000,
  alt: 0x08000000,
  meta: 0x10000000
} as const

/**
 * Returns the lowercase name of a `Qt::Key` code, the name `KeyPayload.key`
 * carries.
 *
 * **Details**
 *
 * Printable keys are named by their lowercase character, function keys
 * `f1` to `f35`, and other keys by name (`return`, `escape`, `pageup`). A code
 * with no name becomes its hexadecimal form, such as `0x1001234`.
 *
 * **Example** (Naming key codes)
 *
 * ```ts import.meta.vitest
 * import { QtKeyboard } from "@jpowersdev/effect-ui-qt"
 *
 * QtKeyboard.keyName(0x41) // => "a"
 * QtKeyboard.keyName(0x01000004) // => "return"
 * QtKeyboard.keyName(0x01000034) // => "f5"
 * ```
 *
 * @see {@link keyCode} for the inverse.
 * @stability experimental
 * @category getters
 * @since 0.1.0
 */
export const keyName = (code: number): string => {
  const name = namedByCode[code]
  if (name !== undefined) return name
  if (code >= F1 && code < F1 + 35) return `f${code - F1 + 1}`
  if (code > 0x20 && code <= 0x10ffff) return Str.toLowerCase(String.fromCodePoint(code))
  return `0x${code.toString(16)}`
}

const codes: Readonly<Record<string, number>> = Rec.fromEntries(
  Arr.map(Rec.toEntries(namedByCode), ([code, name]) => [name, Number(code)] as const)
)

/**
 * Returns the `Qt::Key` code of a lowercase key name.
 *
 * **Gotchas**
 *
 * Throws on a name that is neither a single character, `f1`–`f35`, a `0x`
 * hexadecimal code, nor one of the names {@link keyName} returns.
 *
 * **Example** (Looking up a key code)
 *
 * ```ts import.meta.vitest
 * import { QtKeyboard } from "@jpowersdev/effect-ui-qt"
 *
 * QtKeyboard.keyCode("escape") // => 0x01000000
 * QtKeyboard.keyName(QtKeyboard.keyCode("q")) // => "q"
 * ```
 *
 * @see {@link keyName} for the inverse.
 * @stability experimental
 * @category getters
 * @since 0.1.0
 */
export const keyCode = (name: KeyName): number => {
  const code = codes[name]
  if (code !== undefined) return code
  const f = /^f(\d+)$/.exec(name)
  if (f !== null) {
    const n = Number(f[1])
    if (Num.between(n, { minimum: 1, maximum: 35 })) return F1 + n - 1
  }
  const hex = /^0x([0-9a-f]+)$/i.exec(name)
  if (hex !== null) return Number.parseInt(hex[1]!, 16)
  // One character, however many UTF-16 units it takes.
  if (/^.$/su.test(name)) return Option.getOrThrow(Str.codePointAt(Str.toUpperCase(name), 0))
  throw new Error(`Unknown key name: ${Formatter.formatJson(name)}`)
}

/**
 * Combines a key payload's modifier flags into Qt's {@link Modifier} bits.
 *
 * @stability experimental
 * @category converting
 * @since 0.1.0
 */
export const modifierBits = (
  flags: {
    readonly ctrl?: boolean | undefined
    readonly shift?: boolean | undefined
    readonly alt?: boolean | undefined
    readonly meta?: boolean | undefined
  }
): number =>
  (flags.ctrl === true ? Modifier.ctrl : 0) | (flags.shift === true ? Modifier.shift : 0) |
  (flags.alt === true ? Modifier.alt : 0) |
  (flags.meta === true ? Modifier.meta : 0)

/**
 * Builds a key payload from a `QKeyEvent`'s key code, modifier bits, text and
 * flags.
 *
 * **When to use**
 *
 * Use to build the payload a host or test sends with a key event, so handlers
 * see the same `key` names and flags as for real input.
 *
 * @stability experimental
 * @category constructors
 * @since 0.1.0
 */
export const payload = (
  code: number,
  modifiers: number,
  text: string,
  repeat: boolean,
  editable: boolean
): Qt.KeyPayload => ({
  key: keyName(code),
  text,
  ctrl: (modifiers & Modifier.ctrl) !== 0,
  shift: (modifiers & Modifier.shift) !== 0,
  alt: (modifiers & Modifier.alt) !== 0,
  meta: (modifiers & Modifier.meta) !== 0,
  repeat,
  editable
})

/**
 * One row of a key table for {@link match}: a key name, its modifiers, and the
 * message to send.
 *
 * **Details**
 *
 * `ctrl`, `alt` and `meta` default to `false` and must match exactly. `shift`
 * is ignored unless set. `whileTyping` and `repeat` default to `false`, so a
 * row skips keys typed into a text field and auto-repeated keys.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface Binding<Msg> {
  readonly key: KeyName
  readonly message: Msg
  readonly ctrl?: boolean | undefined
  readonly shift?: boolean | undefined
  readonly alt?: boolean | undefined
  readonly meta?: boolean | undefined
  /**
   * Also matches while a text field has focus.
   *
   * @default false
   */
  readonly whileTyping?: boolean | undefined
  /**
   * Also matches auto-repeated key presses.
   *
   * @default false
   */
  readonly repeat?: boolean | undefined
}

/**
 * Turns a table of {@link Binding} rows into a key handler that returns the
 * first matching row's message.
 *
 * **When to use**
 *
 * Use with an element's `keydown` handler or `QtSubscription.onKeyPress` for
 * keys that belong to one view, such as arrows in a list.
 *
 * **Details**
 *
 * Rows are checked in order. A key whose `defaultPrevented` is set, or that no
 * row matches, returns `undefined`.
 *
 * **Example** (Matching keys against a table)
 *
 * ```ts import.meta.vitest
 * import { QtKeyboard } from "@jpowersdev/effect-ui-qt"
 *
 * const onKey = QtKeyboard.match([
 *   { key: "up", message: "Previous" },
 *   { key: "down", message: "Next" },
 *   { key: "s", ctrl: true, message: "Save", whileTyping: true }
 * ])
 *
 * const press = (code: number, flags: { ctrl?: boolean; editable?: boolean } = {}) =>
 *   QtKeyboard.payload(code, QtKeyboard.modifierBits(flags), "", false, flags.editable ?? false)
 *
 * onKey(press(QtKeyboard.keyCode("down"))) // => "Next"
 * onKey(press(QtKeyboard.keyCode("s"), { ctrl: true, editable: true })) // => "Save"
 * onKey(press(QtKeyboard.keyCode("down"), { editable: true })) // => undefined
 * ```
 *
 * @see `QtSubscription.shortcuts` for application-wide shortcuts, which go
 * through Qt's own shortcut handling.
 * @stability experimental
 * @category combinators
 * @since 0.1.0
 */
export const match =
  <const Rows extends ReadonlyArray<Binding<unknown>>>(table: Rows) =>
  (key: Qt.KeyPayload & { readonly defaultPrevented?: boolean }): Rows[number]["message"] | undefined => {
    if (key.defaultPrevented === true) return undefined
    for (const row of table) {
      if (
        row.key === key.key &&
        key.ctrl === (row.ctrl ?? false) &&
        key.alt === (row.alt ?? false) &&
        key.meta === (row.meta ?? false) &&
        (row.shift === undefined || key.shift === row.shift) &&
        (!key.editable || row.whileTyping === true) &&
        (!key.repeat || row.repeat === true)
      ) {
        return row.message as Rows[number]["message"]
      }
    }
    return undefined
  }
