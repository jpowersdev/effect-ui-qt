---
title: "Query and RouterStack"
description: "Use Effect UI's Query for async data and RouterStack for multi-screen navigation on the Qt host."
sidebar:
  order: 9
---

Effect UI's `Query` and `RouterStack` don't depend on the renderer, so you wire them the same way on Qt as on any other Effect UI host — providing their Layers (query implementations and `RouterStack.layer`) to `QtHost.run`. On Qt, a query updates widgets as data arrives, and a router stack lets you push a detail screen while keeping the previous screen ready when the user goes back.

## Query

Define a `Query.Service` (from `effect/ui`), declare it in your component's `queries`, and match its `AsyncResult` (from `effect/reactivity`) in `view`:

```ts
import { Effect, Schema } from "effect"
import { AsyncResult } from "effect/reactivity"
import { Query } from "effect/ui"
import { Qt, QtHost } from "@jpowersdev/effect-ui-qt"

class GetGreeting extends Query.Service<GetGreeting>()("app/GetGreeting", {
  args: { name: Schema.String },
  success: Schema.String,
  staleTime: "1 minute"
}) {}

const Greeter = Qt.component({
  name: "Greeter",
  model: Schema.Null,
  message: Schema.Never,
  queries: {
    greeting: { query: GetGreeting, args: () => ({ name: "Qt" }) }
  }
}).make({
  init: () => null,
  update: ($) => $.model,
  view: (h) =>
    h.view.children(
      AsyncResult.match(h.queries.greeting, {
        onInitial: () => h.text.children("Loading…"),
        onFailure: () => h.text.children("Failed"),
        onSuccess: ({ value }) => h.text.children(value)
      })
    )
})

QtHost.run(Greeter, {}).pipe(
  Effect.provide(
    GetGreeting.toLayer(({ name }) => Effect.succeed(`Hello, ${name}`))
  ),
  Effect.runFork
)
```

`GetGreeting.toLayer(...)` supplies the query implementation. `onInitial` renders `"Loading…"` while there's no result yet (with a synchronous `Effect.succeed` like this, it may finish immediately), and `onSuccess` renders the value once the query succeeds. In tests, provide the query Layer around the whole test effect rather than directly to `QtTest.mount` (see [Providing Layers](/effect-ui-qt/guides/testing/#providing-layers)).

## RouterStack

In a stack-based app (such as an issue list that pushes an issue detail screen), the parent component stores a `RouterStack.Stack(IssueRoute)` in its Model, listens for navigations with `RouterStack.subscription`, and applies them in `update` with `RouterStack.follow`. Child screens push routes or pop back with Router commands (like `IssueNavigation.Issue.push(...)` and `Router.Back.make()`), and you provide `RouterStack.layer({ routes: IssueRoute, url: "/" })` to `QtHost.run`.

Render the stack inside a single container with `RouterStack.Screens`, and hide covered screens with Qt's `visible` prop:

```ts
h.view.children(
  RouterStack.Screens(h, {
    entries: stack,
    screen: (s, { route }, covered) =>
      s.el("view").prop("visible", !covered).children(
        IssueRoute.match(route, {
          Issues: () => IssueList(s, { key: "issues" }),
          Issue: ({ params }) => IssuePage(s, { key: "issue", props: params })
        })
      )
  })
)
```

The `screen` callback receives Effect UI's host-agnostic builder `s`, which is why this snippet uses `s.el("view").prop("visible", !covered)` instead of `h.view.visible(!covered)`. When `visible` is `false`, `QtHost` hides the widgets and releases their layout space so only the top screen is shown.

Covered screens stay mounted so going back preserves their widgets and Model, along with host state such as scroll position. Because they remain mounted, they also keep rendering and their Subscriptions keep running — pass `covered` into a screen as a prop if it should pause work while hidden.

See [`test/effect-ui.test.ts`](https://github.com/jpowersdev/effect-ui-qt/blob/main/test/effect-ui.test.ts) for complete runnable examples of both `Query` and `RouterStack`.
