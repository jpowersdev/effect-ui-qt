/**
 * Compiles a `Qt.Style` into what the host applies: Yoga properties to set on
 * the widget's `y*` Qt properties, everything else as Qt stylesheet
 * declarations, and, for leaf widgets, padding as content margins.
 *
 * Yoga keys don't go through the stylesheet (as NodeGui's own `qproperty-y*`
 * preprocessing sends them): Qt applies a stylesheet's properties only when it
 * polishes the widget, which a widget that starts hidden never is.
 */
import * as Arr from "effect/Array"
import * as Formatter from "effect/Formatter"
import * as Rec from "effect/Record"
import * as Str from "effect/String"
import type * as Qt from "../Qt.ts"

const unsafeStyleValue = /[;{}\r\n]/
const validId = /^[A-Za-z0-9_-]+$/

/** Validates a widget `id` (`objectName`) before it enters NodeGui's `#id` inline-style selector. */
export const assertValidId = (id: string): void => {
  if (id !== "" && !validId.test(id)) {
    throw new Error(`Invalid widget id ${Formatter.formatJson(id)}: use letters, digits, "-" or "_"`)
  }
}

/** A style's keys and values, set or not. */
export const entries = (style: Qt.Style): Array<[string, Qt.Style[keyof Qt.Style]]> =>
  // oxlint-disable-next-line effecttsgo/prefer-effect-record -- Qt.Style is an interface, so it has no index signature for effect/Record's types
  Object.entries(style)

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

const yogaProperty = (key: string): string => `y${Str.capitalize(key)}`

const kebab = (key: string): string => Str.toLowerCase(Str.replace(key, /[A-Z]/g, "-$&"))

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
  for (const [key, value] of entries(style ?? {})) {
    if (value === undefined || key === "qss") continue
    if (key in yogaDefaults) {
      if (leaf && paddingKeys.has(key)) continue
      yogaKeys.add(key)
      yoga.push([yogaProperty(key), String(value)])
    } else {
      const v = typeof value === "number" && !unitless.has(key) ? `${value}px` : String(value)
      if (unsafeStyleValue.test(v)) {
        throw new Error(
          `Invalid value for style.${key}: ${Formatter.formatJson(v)} (use style.qss for raw Qt stylesheet syntax)`
        )
      }
      css += `${kebab(key)}: ${v};\n`
    }
  }
  for (const key of previousYogaKeys ?? []) {
    if (!yogaKeys.has(key)) yoga.push([yogaProperty(key), yogaDefaults[key]!])
  }
  if (style?.qss !== undefined) css += `${style.qss}\n`
  return { css, yoga, yogaKeys, margins: leaf && style !== undefined ? marginsOf(style) : [0, 0, 0, 0] }
}

// NodeGui runs an inline stylesheet through postcss-nodegui-autoprefixer,
// which turns these declarations into the `qproperty-y*` Yoga properties
// named here. Qt sets a stylesheet's properties when it polishes the widget
// and never unsets them, so a declaration a later stylesheet leaves out would
// keep its effect: a removed border would keep its room. The host resets each
// one a stylesheet dropped. `display` is left out: the host sets it itself.
const prefixed: Readonly<Record<string, string>> = {
  "align-items": "yAlignItems",
  "align-content": "yAlignContent",
  "align-self": "yAlignSelf",
  "justify-content": "yJustifyContent",
  direction: "yDirection",
  "flex-direction": "yFlexDirection",
  overflow: "yOverflow",
  position: "yPosition",
  "flex-wrap": "yFlexWrap",
  flex: "yFlex",
  "flex-grow": "yFlexGrow",
  "flex-shrink": "yFlexShrink",
  "aspect-ratio": "yAspectRatio",
  top: "yTop",
  right: "yRight",
  bottom: "yBottom",
  left: "yLeft",
  "flex-basis": "yFlexBasis",
  "min-width": "yMinWidth",
  "min-height": "yMinHeight",
  width: "yWidth",
  height: "yHeight",
  "max-width": "yMaxWidth",
  "max-height": "yMaxHeight",
  "padding-top": "yPaddingTop",
  "padding-right": "yPaddingRight",
  "padding-bottom": "yPaddingBottom",
  "padding-left": "yPaddingLeft",
  "padding-horizontal": "yPaddingHorizontal",
  "padding-vertical": "yPaddingVertical",
  padding: "yPadding",
  "margin-top": "yMarginTop",
  "margin-right": "yMarginRight",
  "margin-bottom": "yMarginBottom",
  "margin-left": "yMarginLeft",
  "margin-horizontal": "yMarginHorizontal",
  "margin-vertical": "yMarginVertical",
  margin: "yMargin",
  "border-top": "yBorderTop",
  "border-right": "yBorderRight",
  "border-bottom": "yBorderBottom",
  "border-left": "yBorderLeft",
  "border-horizontal": "yBorderHorizontal",
  "border-vertical": "yBorderVertical",
  border: "yBorder",
  "border-top-width": "yBorderTop",
  "border-right-width": "yBorderRight",
  "border-bottom-width": "yBorderBottom",
  "border-left-width": "yBorderLeft",
  "border-horizontal-width": "yBorderHorizontal",
  "border-vertical-width": "yBorderVertical",
  "border-width": "yBorder"
}

// What unsets each one. Borders are numbers, where NaN is Yoga's "undefined":
// zero would hide a border the stylesheet sets for every edge.
const prefixedDefaults: Readonly<Record<string, string | number>> = {
  ...Rec.fromEntries(Arr.map(Rec.keys(yogaDefaults), (key) => [yogaProperty(key), yogaDefaults[key]!] as const)),
  yDirection: "inherit",
  yOverflow: "visible",
  yAspectRatio: Number.NaN,
  yBorderTop: Number.NaN,
  yBorderRight: Number.NaN,
  yBorderBottom: Number.NaN,
  yBorderLeft: Number.NaN,
  yBorderHorizontal: Number.NaN,
  yBorderVertical: Number.NaN,
  yBorder: Number.NaN
}

const declaration = /(?:^|[;{\s])(-?[a-zA-Z][a-zA-Z-]*)\s*:/g

/** The Yoga properties a stylesheet sets through NodeGui's `qproperty-y*` preprocessing. */
export const prefixedProperties = (css: string): ReadonlySet<string> => {
  const found = new Set<string>()
  for (const [, name] of Str.matchAll(css, declaration)) {
    const lower = Str.toLowerCase(name!)
    const property = prefixed[lower] ??
      (Str.startsWith(lower, "qproperty-y") ? Str.slice(name!, "qproperty-".length) : undefined)
    if (property !== undefined && property in prefixedDefaults) found.add(property)
  }
  return found
}

/** Unsets the Yoga properties `previous` set that `next` doesn't. */
export const resetDropped = (
  widget: { setProperty(name: string, value: string | number): void },
  previous: ReadonlySet<string> | undefined,
  next: ReadonlySet<string>
): void => {
  for (const property of previous ?? []) {
    if (!next.has(property)) widget.setProperty(property, prefixedDefaults[property]!)
  }
}
