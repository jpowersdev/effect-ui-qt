/**
 * Key names and matching for Qt key events.
 *
 * @stability experimental
 * @since 0.0.0
 */
import type * as Qt from "./Qt.ts"

const named: Readonly<Record<number, string>> = {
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
}

const F1 = 0x01000030

/** Qt keyboard modifier bits. */
export const Modifier = {
  shift: 0x02000000,
  ctrl: 0x04000000,
  alt: 0x08000000,
  meta: 0x10000000
} as const

/** The lowercase name of a `Qt::Key` code: `"a"`, `"7"`, `"return"`, `"f5"`. */
export const keyName = (code: number): string => {
  const name = named[code]
  if (name !== undefined) return name
  if (code >= F1 && code < F1 + 35) return `f${code - F1 + 1}`
  if (code > 0x20 && code < 0x01000000) return String.fromCodePoint(code).toLowerCase()
  return `0x${code.toString(16)}`
}

const codes: Readonly<Record<string, number>> = Object.fromEntries(
  Object.entries(named).map(([code, name]) => [name, Number(code)])
)

/** The `Qt::Key` code of a lowercase key name: the inverse of {@link keyName}. */
export const keyCode = (name: string): number => {
  const code = codes[name]
  if (code !== undefined) return code
  const f = /^f(\d+)$/.exec(name)
  if (f !== null) return F1 + Number(f[1]) - 1
  if ([...name].length === 1) return name.toUpperCase().codePointAt(0)!
  throw new Error(`Unknown key name: ${JSON.stringify(name)}`)
}

/** Modifier bits from key payload flags. */
export const modifierBits = (
  flags: { readonly ctrl?: boolean | undefined; readonly shift?: boolean | undefined; readonly alt?: boolean | undefined; readonly meta?: boolean | undefined }
): number =>
  (flags.ctrl ? Modifier.ctrl : 0) | (flags.shift ? Modifier.shift : 0) | (flags.alt ? Modifier.alt : 0) |
  (flags.meta ? Modifier.meta : 0)

/** Builds a {@link Qt.KeyPayload} from a `QKeyEvent`'s parts. */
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

/** A row of {@link match}: a key and its modifiers. */
export interface Binding<Msg> {
  readonly key: string
  readonly message: Msg
  readonly ctrl?: boolean | undefined
  readonly shift?: boolean | undefined
  readonly alt?: boolean | undefined
  readonly meta?: boolean | undefined
  /** Also match while a text field has focus. */
  readonly whileTyping?: boolean | undefined
  readonly repeat?: boolean | undefined
}

/**
 * A key handler from a table: the first matching row's message. Use it with
 * `keydown` or `QtSubscription.onKeyPress`. For application shortcuts prefer
 * `QtSubscription.shortcuts`, which uses Qt's own shortcut system.
 */
export const match = <const Rows extends ReadonlyArray<Binding<unknown>>>(table: Rows) =>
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
