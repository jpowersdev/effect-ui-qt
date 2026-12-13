/**
 * Hot reload for Qt apps in development: edit a component's module and the
 * running window takes the new code without losing its state.
 *
 * **Details**
 *
 * The Qt host sets `hot: true`, so in development `Renderer.mount` registers
 * its root with Effect UI's swap hook (`globalThis[Symbol.for("effect/ui/hot/swap")]`).
 * In the browser Vite calls that hook; under qode, this module does: it
 * watches files, re-imports a changed module under a fresh URL, and hands the
 * hook the module's component exports, first and new. The hook swaps
 * components in place, keeping each instance's Model, or declines when a
 * change can't keep them (a Model or props Schema the state no longer fits,
 * children it would lose). A declined change, or a change to a module that
 * exports no components, needs a restart, which `onReload` hears.
 *
 * Only the changed module is re-imported: a module that imports it keeps the
 * first exports, which the swap updates in place for components. A module's
 * other exports (Schemas, constants, refs) aren't swapped: the new components
 * use the new copies, and importers keep the first ones.
 *
 * @stability experimental
 * @since 0.1.0
 */
import * as Arr from "effect/Array"
import * as Effect from "effect/Effect"
import * as Layer from "effect/Layer"
import * as Rec from "effect/Record"
import type * as Scope from "effect/Scope"
import * as Str from "effect/String"
import * as Component from "effect/ui/Component"
// oxlint-disable-next-line effecttsgo/node-builtin-import -- the hot-reload watcher; effect's FileSystem and Path need @effect/platform-node, which this package doesn't depend on
import { existsSync, watch as watchFiles } from "node:fs"
// oxlint-disable-next-line effecttsgo/node-builtin-import -- the hot-reload watcher; effect's FileSystem and Path need @effect/platform-node, which this package doesn't depend on
import { stat } from "node:fs/promises"
// oxlint-disable-next-line effecttsgo/node-builtin-import -- the hot-reload watcher; effect's FileSystem and Path need @effect/platform-node, which this package doesn't depend on
import { basename, join, relative, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const swapKey = Symbol.for("effect/ui/hot/swap")

type Exports = Readonly<Record<string, unknown>>
type Swap = (first: Exports, next: Exports, names: ReadonlyArray<string>) => boolean

/**
 * What {@link reload} resolved with: `"swapped"`, `"restart"` or `"inactive"`.
 * Import errors reject the promise rather than resolving with `"failed"`.
 *
 * @stability experimental
 * @category models
 * @since 0.2.0
 */
export type ReloadOutcome = Exclude<Outcome, "failed">

/**
 * What a reload did: `"swapped"`, `"restart"`, `"inactive"` or `"failed"`.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export type Outcome =
  /** The window took the new code. */
  | "swapped"
  /** The change can't keep state, or the module exports no components. */
  | "restart"
  /** No hot root is mounted, as in production. */
  | "inactive"
  /** The new code failed to load, such as with a syntax error. */
  | "failed"

/**
 * Options for {@link watch} and {@link layer}.
 *
 * @stability experimental
 * @category models
 * @since 0.1.0
 */
export interface Options {
  /**
   * File extensions to reload.
   *
   * @default [".ts", ".mts", ".js", ".mjs"]
   */
  readonly extensions?: ReadonlyArray<string> | undefined
  /**
   * Hears each reload, with the error when the new code failed to load.
   * Defaults to logging one line to stderr.
   */
  readonly onReload?: ((file: string, outcome: Outcome, error?: unknown) => void) | undefined
}

const defaultExtensions = [".ts", ".mts", ".js", ".mjs"]

const log = (file: string, outcome: Outcome, error?: unknown): void => {
  const message = {
    swapped: "swapped",
    restart: "needs a restart to apply",
    inactive: "changed, but no hot root is mounted",
    failed: "failed to load"
  }[outcome]
  // oxlint-disable-next-line effecttsgo/global-console -- the documented default of onReload: one line to stderr, from a file watcher outside any fiber
  console.error(`[effect-ui-qt] hot: ${file} ${message}`, ...(error === undefined ? [] : [error]))
}

let generation = 0

// oxlint-disable-next-line effecttsgo/async-function -- a public Promise API, called by hand or from a file watcher, outside any fiber
const reloadChecked = async (file: string | URL, isActive?: () => boolean): Promise<ReloadOutcome> => {
  const url = typeof file === "string" ? pathToFileURL(file).href : file.href
  const swap = (globalThis as unknown as Record<symbol, Swap | undefined>)[swapKey]
  if (swap === undefined) return "inactive"
  // The first import is cached, so this is the module the app runs.
  const first: Exports = await import(url)
  const next: Exports = await import(`${url}?hot=${++generation}`)
  if (isActive !== undefined && !isActive()) return "inactive"
  // Offer only components: the hook declines any other export that changed,
  // and a re-import makes a new copy of every export.
  const names = Arr.filter(
    Arr.union(Rec.keys(first), Rec.keys(next)),
    (name) => Component.isComponent(first[name]) || Component.isComponent(next[name])
  )
  if (names.length === 0) return "restart"
  return swap(first, next, names) ? "swapped" : "restart"
}

/**
 * Re-imports a changed module and offers its component exports to Effect UI's
 * swap hook, resolving with what happened.
 *
 * **When to use**
 *
 * Use when your own watcher or build step decides when a module changed,
 * instead of {@link watch}.
 *
 * **Details**
 *
 * Resolves with `"inactive"` when no hot root is mounted, `"restart"` when
 * the module exports no components or the swap declines, and `"swapped"`
 * otherwise.
 *
 * **Gotchas**
 *
 * The promise rejects when the new code fails to load, such as with a syntax
 * error: `reload` never resolves with `"failed"`, which only {@link watch}
 * reports.
 *
 * @see {@link watch} to call it for each file that changes.
 *
 * @stability experimental
 * @category hot reloading
 * @since 0.1.0
 */
// oxlint-disable-next-line effecttsgo/async-function -- a public Promise API, called by hand or from a file watcher, outside any fiber
export const reload = async (file: string | URL): Promise<ReloadOutcome> => reloadChecked(file)

const ignoredSegment = (segment: string): boolean => segment === "node_modules" || Str.startsWith(segment, ".")

/**
 * Watches files or directories, recursively, for the life of the Scope and
 * hot-reloads each module that changes.
 *
 * **Details**
 *
 * Only files with one of `extensions` reload; names starting with a dot (as
 * editors' temporary files and dot-directories do) and `node_modules` are
 * skipped. Changes to the process's entry module report `"restart"` without
 * re-executing it. A file reloads 50ms after its last change, so an editor's
 * several writes count as one, and a file deleted in that time is skipped.
 * Each reload's {@link Outcome} goes to `onReload`.
 *
 * @see {@link layer} to provide it beside `QtHost.run`.
 * @see {@link reload} to reload one module by hand.
 *
 * @stability experimental
 * @category hot reloading
 * @since 0.1.0
 */
export const watch = (
  paths: ReadonlyArray<string | URL>,
  options?: Options
): Effect.Effect<void, never, Scope.Scope> =>
  Effect.gen(function*() {
    const extensions = options?.extensions ?? defaultExtensions
    const report = options?.onReload ?? log
    const entry = process.argv[1] !== undefined && process.argv[1] !== "" ? resolve(process.argv[1]) : undefined
    const pending = new Map<string, ReturnType<typeof setTimeout>>()
    const inFlight = new Map<string, Promise<void>>()
    let closed = false

    yield* Effect.addFinalizer(() =>
      Effect.sync(() => {
        closed = true
        for (const timer of pending.values()) clearTimeout(timer)
        pending.clear()
      })
    )

    const scheduleReload = (file: string): void => {
      const previous = inFlight.get(file) ?? Promise.resolve()
      const current = previous.then(() => {
        if (closed || !existsSync(file)) return
        if (entry !== undefined && resolve(file) === entry) {
          report(file, "restart")
          return
        }
        return reloadChecked(file, () => !closed).then(
          (outcome) => {
            if (!closed) report(file, outcome)
          },
          (error) => {
            if (!closed) report(file, "failed", error)
          }
        )
      })
      inFlight.set(file, current)
      void current.finally(() => {
        if (inFlight.get(file) === current) inFlight.delete(file)
      })
    }

    const onChange = (file: string, rel: string) => {
      if (closed) return
      if (!Arr.some(extensions, (ext) => Str.endsWith(file, ext))) return
      // Editors' temporary files (`.#Main.ts`, `.!123!Main.ts`), dot-dirs and `node_modules`.
      if (Arr.some(Str.split(rel, /[\\/]/), ignoredSegment)) return
      // Editors write a file in several steps: settle first.
      clearTimeout(pending.get(file))
      pending.set(
        file,
        // oxlint-disable-next-line effecttsgo/global-timers -- a debounce in a file watcher's callback, outside any fiber
        setTimeout(() => {
          pending.delete(file)
          if (closed || !existsSync(file)) return
          scheduleReload(file)
        }, 50)
      )
    }

    // Acquire each watcher in its own finalizer so a failing later path closes
    // every watcher opened before it.
    for (const path of paths) {
      const target = typeof path === "string" ? path : fileURLToPath(path)
      const stats = yield* Effect.promise(() =>
        stat(target).catch((cause) => {
          throw new Error(`QtHot.watch: cannot watch ${target}`, { cause })
        })
      )
      const directory = stats.isDirectory()
      yield* Effect.acquireRelease(
        Effect.sync(() => {
          const watcher = watchFiles(target, { recursive: directory }, (_event, name) => {
            if (directory && name === null) return
            const file = directory ? join(target, name!) : target
            const rel = directory ? relative(target, file) : basename(file)
            onChange(file, rel)
          })
          watcher.on("error", (error) => {
            if (!closed) report(target, "failed", error)
          })
          return watcher
        }),
        (watcher) => Effect.sync(() => watcher.close())
      )
    }
  })

/**
 * Layer that runs {@link watch} for its lifetime.
 *
 * **When to use**
 *
 * Use when developing an app, provided beside `QtHost.run`, so the window
 * takes code changes without restarting.
 *
 * **Example** (Hot-reloading an app's directory)
 *
 * ```ts
 * QtHost.run(App, {}).pipe(
 *   Effect.provide(QtHot.layer([new URL(".", import.meta.url)])),
 *   Effect.runFork
 * )
 * ```
 *
 * @stability experimental
 * @category layers
 * @since 0.1.0
 */
export const layer = (paths: ReadonlyArray<string | URL>, options?: Options): Layer.Layer<never> =>
  Layer.effectDiscard(watch(paths, options))
