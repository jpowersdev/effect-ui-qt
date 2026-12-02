/**
 * Lets a test driver learn whether a global listener heard the event it just
 * fired, and whether a handler produced a message. Mirrors
 * `@effect/ui-opentui`'s internal module of the same name.
 */
export interface Heard {
  heard: boolean
  handled: boolean
}

let current: Heard | undefined

export const observe = <A>(fire: () => A): readonly [A, Heard] => {
  const outer = current
  const own: Heard = current = { heard: false, handled: false }
  try {
    return [fire(), own]
  } finally {
    current = outer
  }
}

export const hear = (handled: boolean): void => {
  if (current === undefined) return
  current.heard = true
  if (handled) current.handled = true
}
