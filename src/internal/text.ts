/**
 * Untyped values as text: attributes and props reach the host as `unknown`.
 */

/** An attribute's text, with none as "". */
export const text = (value: unknown): string =>
  value === undefined || value === null
    ? ""
    // oxlint-disable-next-line typescript/no-base-to-string -- untyped, and String() is what's meant: an object prints through its own toString
    : String(value)
