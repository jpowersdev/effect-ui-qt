// Effect UI's host-agnostic Query and RouterStack, on real Qt widgets.
import { assert, describe, it } from "@effect/vitest"
import { Array as Arr, Deferred, Effect, Option, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Command, Head, Query, Route, Router, RouterStack, UiSchema } from "effect/ui"
import { Qt } from "../src/index.ts"
import { QtTest } from "../src/testing/index.ts"

// -- Query ------------------------------------------------------------------

class GetGreeting extends Query.Service<GetGreeting>()("test/GetGreeting", {
  args: { name: Schema.String },
  success: Schema.String,
  staleTime: "1 minute"
}) {}

const Greeter = Qt.component({
  name: "Greeter",
  model: Schema.Null,
  message: Schema.Never,
  queries: { greeting: { query: GetGreeting, args: () => ({ name: "Qt" }) } }
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.view.children(
      AsyncResult.match(h.queries.greeting, {
        onInitial: () => h.text.children("Loading…"),
        onFailure: () => h.text.children("Failed"),
        onSuccess: ({ value }) => h.text.attr("id", "greeting").children(value)
      })
    )
})

describe("Query on real widgets", () => {
  it.effect("shows loading, then the fetched value", () => {
    // Layers wrap the whole test: one provided to `mount` alone would close
    // when `mount` returns, taking the query's implementation with it.
    const gate = Deferred.makeUnsafe<void>()
    return Effect.gen(function*() {
      const app = yield* QtTest.mount(Greeter, {})
      assert.deepStrictEqual(app.texts(), ["Loading…"])
      yield* Deferred.succeed(gate, undefined)
      yield* app.settle
      assert.deepStrictEqual(app.texts(), ["Hello, Qt"])
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(GetGreeting.toLayer(({ name }) => Deferred.await(gate).pipe(Effect.as(`Hello, ${name}`)))))
  })
})

// -- RouterStack ------------------------------------------------------------

const IssueRoute = Route.union({
  Issues: Route.make("/"),
  Issue: Route.make("/issues/:id", { params: { id: Schema.Finite } })
})
const IssueNavigation = Router.navigable(IssueRoute)

const ListMessage = UiSchema.TaggedEnum({ Opened: { id: Schema.Finite } })

const IssueList = Qt.component({ name: "IssueList", model: Schema.Null, message: ListMessage }).make({
  init: () => null,
  update: {
    Opened: ($, { id }) => $.run(IssueNavigation.Issue.push({ params: { id } }).pipe(Command.asNoop))
  },
  view: (h) =>
    h.view.children(
      h.button.on("clicked", ListMessage.Opened({ id: 1 })).children("#1 Crash on start"),
      h.button.on("clicked", ListMessage.Opened({ id: 2 })).children("#2 Slow search")
    )
})

const IssuePage = Qt.component({
  name: "IssuePage",
  props: Schema.Struct({ id: Schema.Finite }),
  model: Schema.Null,
  message: Schema.Never
}).make({
  init: () => null,
  update: ($) => $.model,
  head: ($) => [Head.title(`Issue #${$.props.id}`)],
  view: (h) => h.text.children(`Issue #${h.props.id}`)
})

const TrackerMessage = UiSchema.TaggedEnum({
  Navigated: { navigation: RouterStack.Navigation(IssueRoute) },
  PressedBack: {}
})

const Tracker = Qt.component({
  name: "Tracker",
  props: Schema.Struct({ stack: RouterStack.Stack(IssueRoute) }),
  model: RouterStack.Stack(IssueRoute),
  message: TrackerMessage
}).make({
  init: ($) => $.props.stack,
  update: {
    Navigated: ($, { navigation }) => $.set(RouterStack.follow(IssueRoute, $.model, navigation)),
    PressedBack: ($) => $.run(Router.Back.make().pipe(Command.asNoop))
  },
  subscriptions: ({ model }) => [
    RouterStack.subscription(IssueRoute, model, (navigation) => TrackerMessage.Navigated({ navigation }))
  ],
  view: (h, stack) =>
    h.view.style({ flexDirection: "column" }).children(
      h.button.enabled(stack.length > 1).on("clicked", TrackerMessage.PressedBack()).children("Back"),
      RouterStack.Screens(h, {
        entries: stack,
        // A covered screen stays mounted; the host's `visible` hides it.
        screen: (s, { route }, covered) =>
          s.el("view").prop("visible", !covered).children(
            IssueRoute.match(route, {
              Issues: () => IssueList(s, { key: "issues" }),
              Issue: ({ params }) => IssuePage(s, { key: "issue", props: params })
            })
          )
      })
    )
})

describe("RouterStack on real widgets", () => {
  it.effect("pushes a screen, keeps the covered one, and goes back", () =>
    Effect.gen(function*() {
      const app = yield* QtTest.mount(Tracker, RouterStack.props(IssueRoute))
      assert.deepStrictEqual(app.texts(), ["Back", "#1 Crash on start", "#2 Slow search"])
      const issue = (text: string) =>
        Option.getOrThrow(Arr.findFirst(app.widgets(), (w) => w.isVisible() && (w as any).text?.() === text))
      const list = issue("#2 Slow search")
      yield* app.click(list)
      assert.deepStrictEqual(app.texts(), ["Back", "Issue #2"])
      assert.strictEqual(app.window.windowTitle(), "Issue #2")
      yield* app.click("Back")
      assert.deepStrictEqual(app.texts(), ["Back", "#1 Crash on start", "#2 Slow search"])
      assert.strictEqual(issue("#2 Slow search"), list, "the covered screen's widgets came back")
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(RouterStack.layer({ routes: IssueRoute, url: "/" }))))
})
