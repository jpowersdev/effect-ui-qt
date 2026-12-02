/**
 * Compiles a `Qt.Style` into what the host applies: Yoga properties to set on
 * the widget's `y*` Qt properties, everything else as Qt stylesheet
 * declarations, and, for leaf widgets, padding as content margins.
 *
 * Yoga keys don't go through the stylesheet (as NodeGui's own `qproperty-y*`
 * preprocessing sends them): Qt applies a stylesheet's properties only when it
 * polishes the widget, which a widget that starts hidden never is.
 */
import type * as Qt from "../Qt.ts"

// Yoga keys and the value that restores Yoga's default once a key is removed.
// NodeGui parses lengths with `std::stof`, so "nan" is Yoga's "undefined".
const yogaDefaults: Readonly<Record<string, string>> = {
  flex: "0",
  flexGrow: "0",
  flexShrink: "0",
  flexBasis: "auto",
  flexDirection: "column",
  flexWrap: "no-wrap",
  justifyContent: "flex-start",
  alignItems: "stretch",
  alignSelf: "auto",
  alignContent: "flex-start",
  position: "relative",
  top: "nan",
  right: "nan",
  bottom: "nan",
  left: "nan",
  width: "nan",
  height: "nan",
  minWidth: "nan",
  minHeight: "nan",
  maxWidth: "nan",
  maxHeight: "nan",
  margin: "nan",
  marginTop: "nan",
  marginRight: "nan",
  marginBottom: "nan",
  marginLeft: "nan",
  marginHorizontal: "nan",
  marginVertical: "nan",
  padding: "nan",
  paddingTop: "nan",
  paddingRight: "nan",
  paddingBottom: "nan",
  paddingLeft: "nan",
  paddingHorizontal: "nan",
  paddingVertical: "nan"
}

const paddingKeys: ReadonlySet<string> = new Set([
  "padding",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
  "paddingHorizontal",
  "paddingVertical"
])

// Stylesheet keys whose numbers carry no unit.
const unitless: ReadonlySet<string> = new Set(["fontWeight"])

const yogaProperty = (key: string): string => `y${key[0]!.toUpperCase()}${key.slice(1)}`

const kebab = (key: string): string => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)

/** Left, top, right, bottom. */
export type Margins = readonly [number, number, number, number]

export interface Compiled {
  readonly css: string
  /** Yoga properties to set, as `[qtProperty, value]`, including resets. */
  readonly yoga: ReadonlyArray<readonly [string, string]>
  /** The Yoga keys this style sets, to reset once one goes. */
  readonly yogaKeys: ReadonlySet<string>
  /** Content margins for a leaf widget's padding. */
  readonly margins: Margins
}

const marginsOf = (style: Qt.Style): Margins => {
  const all = style.padding ?? 0
  const h = style.paddingHorizontal ?? all
  const v = style.paddingVertical ?? all
  return [style.paddingLeft ?? h, style.paddingTop ?? v, style.paddingRight ?? h, style.paddingBottom ?? v]
}

/**
 * `leaf` widgets take padding as content margins: Yoga padding only insets a
 * container's children, and stylesheet padding would switch a native control
 * to stylesheet drawing.
 */
export const compile = (
  style: Qt.Style | undefined,
  previousYogaKeys: ReadonlySet<string> | undefined,
  leaf: boolean
): Compiled => {
  let css = ""
  const yoga: Array<readonly [string, string]> = []
  const yogaKeys = new Set<string>()
  for (const [key, value] of Object.entries(style ?? {})) {
    if (value === undefined || key === "qss") continue
    if (key in yogaDefaults) {
      if (leaf && paddingKeys.has(key)) continue
      yogaKeys.add(key)
      yoga.push([yogaProperty(key), String(value)])
    } else {
      const v = typeof value === "number" && !unitless.has(key) ? `${value}px` : String(value)
      css += `${kebab(key)}: ${v};\n`
    }
  }
  for (const key of previousYogaKeys ?? []) {
    if (!yogaKeys.has(key)) yoga.push([yogaProperty(key), yogaDefaults[key]!])
  }
  if (style?.qss !== undefined) css += `${style.qss}\n`
  return { css, yoga, yogaKeys, margins: leaf && style !== undefined ? marginsOf(style) : [0, 0, 0, 0] }
}
