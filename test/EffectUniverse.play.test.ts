import { describe, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { FetchHttpClient } from "effect/http"
import { Locator, TestHost } from "effect/ui/testing"
import { type Catalog, EffectUniverse } from "../examples/effect-universe/EffectUniverse.ts"
import { QtPlay, TestQtEvents } from "../src/testing/index.ts"

const layer = Layer.mergeAll(TestHost.layer(), TestQtEvents.layer, FetchHttpClient.layer)

const fixture: Catalog = {
  generatedAt: "2026-12-13T05:43:50.791Z",
  effectLatestV4: "4.2.1",
  repositoryCount: 2,
  repositories: [
    {
      repo: "anomalyco/opencode",
      url: "https://github.com/anomalyco/opencode",
      docsUrl: "https://opencode.ai",
      topic: "ai-agents-mcp",
      topicLabel: "AI, Agents & MCP",
      summary: "Effect client SDK, codemode, and schema-first AI APIs for the OpenCode coding agent.",
      details: "Ships a CLI and schema-first Effect packages.",
      packages: [
        {
          name: "@opencode/ai",
          version: "2.5.1",
          effectRange: "4.1.0",
          effectDepKind: "dependency",
          latestPublishedAt: "2026-12-09T19:39:38.414Z"
        },
        {
          name: "@opencode/codemode",
          version: "2.5.1",
          effectRange: "4.1.0",
          effectDepKind: "dependency",
          latestPublishedAt: "2026-12-09T20:29:02.772Z"
        }
      ]
    },
    {
      repo: "rjdellecese/confect",
      url: "https://github.com/rjdellecese/confect",
      docsUrl: "https://confect.dev",
      topic: "databases-storage",
      topicLabel: "Databases & Storage",
      summary: "Full-stack Effect integration for Convex databases, React, and Foldkit.",
      details: "Typed Convex functions and schemas for Effect.",
      packages: [
        {
          name: "@confect/core",
          version: "1.0.0",
          effectRange: "^4.2.0",
          effectDepKind: "peer",
          latestPublishedAt: "2026-12-12T10:00:00.000Z"
        }
      ]
    }
  ]
}

describe("EffectUniverse on TestHost", () => {
  it.effect("searches repositories and filters inspector", () =>
    Effect.gen(function*() {
      const play = yield* QtPlay.make(EffectUniverse, { initialCatalog: fixture })
      yield* play.fill(Locator.attr("id", "search"), "anomalyco/opencode")
      yield* play.expect(Locator.attr("id", "repo-title")).toHaveText("anomalyco/opencode")
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(layer)))

  it.effect("clicks a package row to copy its install command", () =>
    Effect.gen(function*() {
      const play = yield* QtPlay.make(EffectUniverse, { initialCatalog: fixture })
      yield* play.fill(Locator.attr("id", "search"), "anomalyco/opencode")
      yield* play.click(Locator.attr("id", "pkg-row-1"))
      yield* play.expect(Locator.attr("id", "status")).toHaveText("Copied: pnpm add @opencode/codemode")
      // oxlint-disable-next-line effecttsgo/strict-effect-provide -- a test is its own entry point, with a fresh layer each
    }).pipe(Effect.provide(layer)))
})
