import type { Catalog } from "./EffectUniverse.ts"

// Checked-in fixture for deterministic offline CI smoke tests and screenshots.
export const smokeCatalog: Catalog = {
  generatedAt: "2026-12-13T05:43:50.791Z",
  effectLatestV4: "4.2.1",
  repositoryCount: 10,
  repositories: [
    {
      repo: "anomalyco/opencode",
      url: "https://github.com/anomalyco/opencode",
      docsUrl: "https://opencode.ai",
      topic: "ai-agents-mcp",
      topicLabel: "AI, Agents & MCP",
      summary: "Effect client SDK, codemode, and schema-first AI APIs for the OpenCode coding agent.",
      details:
        "Ships a CLI (@opencode/cli) with built-in build and plan agents, plus a desktop app. The Effect-built packages @opencode/ai, @opencode/codemode, and @opencode/client provide schema-first APIs for text, images, video, speech, and embeddings.",
      packages: [
        {
          name: "@opencode/ai",
          version: "2.5.1",
          effectRange: "4.1.0",
          effectDepKind: "dependency",
          latestPublishedAt: "2026-12-12T19:39:38.414Z"
        },
        {
          name: "@opencode/codemode",
          version: "2.5.1",
          effectRange: "4.1.0",
          effectDepKind: "dependency",
          latestPublishedAt: "2026-12-12T20:29:02.772Z"
        },
        {
          name: "@opencode/client",
          version: "2.5.1",
          effectRange: "4.1.0",
          effectDepKind: "dependency",
          latestPublishedAt: "2026-12-12T20:30:10.000Z"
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
      details:
        "Provides typed Convex queries, mutations, and actions backed by Effect Schema. Includes React hooks and Foldkit bindings for end-to-end reactive applications.",
      packages: [
        {
          name: "@confect/core",
          version: "1.2.0",
          effectRange: "^4.2.0",
          effectDepKind: "peer",
          latestPublishedAt: "2026-12-11T15:00:00.000Z"
        },
        {
          name: "@confect/react",
          version: "1.2.0",
          effectRange: "^4.2.0",
          effectDepKind: "peer",
          latestPublishedAt: "2026-12-11T15:05:00.000Z"
        }
      ]
    },
    {
      repo: "foldkit/foldkit",
      url: "https://github.com/foldkit/foldkit",
      docsUrl: "https://foldkit.dev",
      topic: "state-ui",
      topicLabel: "State & UI",
      summary: "Elm-inspired TypeScript frontend framework built natively on Effect.",
      details:
        "Models UI state with tagged messages, pure updates, and typed Effect commands for predictable frontend architecture.",
      packages: [
        {
          name: "foldkit",
          version: "0.8.4",
          effectRange: "^4.2.0",
          effectDepKind: "peer",
          latestPublishedAt: "2026-12-10T18:12:00.000Z"
        }
      ]
    },
    {
      repo: "alchemy-run/alchemy",
      url: "https://github.com/alchemy-run/alchemy",
      docsUrl: "https://alchemy.run",
      topic: "cloud-infrastructure",
      topicLabel: "Cloud & Infrastructure",
      summary: "Infrastructure as Effects — declarative cloud resources and deployments built on Effect.",
      details:
        "Defines Cloudflare Workers, queues, storage, and cloud resources as composable Effect layers with typed outputs and teardown.",
      packages: [
        {
          name: "alchemy",
          version: "0.91.0",
          effectRange: "^4.2.0",
          effectDepKind: "dependency",
          latestPublishedAt: "2026-12-10T12:00:00.000Z"
        }
      ]
    },
    {
      repo: "statelyai/xstate",
      url: "https://github.com/statelyai/xstate",
      docsUrl: "https://stately.ai/docs",
      topic: "state-ui",
      topicLabel: "State & UI",
      summary: "Official Effect integration for XState state machines, statecharts, and actors.",
      details: "Bridges XState actor systems with Effect fibers, scopes, and typed error channels.",
      packages: [
        {
          name: "@xstate/effect",
          version: "0.4.0",
          effectRange: "^4.2.0",
          effectDepKind: "peer",
          latestPublishedAt: "2026-12-09T14:20:00.000Z"
        }
      ]
    },
    {
      repo: "TanStack/ai",
      url: "https://github.com/TanStack/ai",
      docsUrl: "https://tanstack.com/ai/latest",
      topic: "ai-agents-mcp",
      topicLabel: "AI, Agents & MCP",
      summary: "Effect integration for TanStack AI provider-agnostic streaming chat, tools, and agents.",
      details: "Exposes streaming completions and structured tool execution as Effect streams and services.",
      packages: [
        {
          name: "@tanstack/ai-effect",
          version: "0.3.1",
          effectRange: "^4.2.0",
          effectDepKind: "peer",
          latestPublishedAt: "2026-12-09T11:00:00.000Z"
        }
      ]
    },
    {
      repo: "middleapi/orpc",
      url: "https://github.com/middleapi/orpc",
      docsUrl: "https://orpc.dev",
      topic: "http-rpc-apis",
      topicLabel: "HTTP, RPC & APIs",
      summary: "Official Effect integration for oRPC end-to-end typesafe APIs.",
      details: "Connects oRPC procedures and clients directly with Effect Schema validation and typed error channels.",
      packages: [
        {
          name: "@orpc/effect",
          version: "1.4.2",
          effectRange: "^4.2.0",
          effectDepKind: "peer",
          latestPublishedAt: "2026-12-08T16:45:00.000Z"
        }
      ]
    },
    {
      repo: "getsentry/sentry-javascript",
      url: "https://github.com/getsentry/sentry-javascript",
      docsUrl: "https://sentry.io",
      topic: "observability",
      topicLabel: "Observability",
      summary: "Official Sentry error tracking and tracing integration for Effect.",
      details: "Reports Effect fiber failures and OpenTelemetry spans to Sentry with cause attribution.",
      packages: [
        {
          name: "@sentry/effect",
          version: "9.12.0",
          effectRange: "^4.2.0",
          effectDepKind: "peer",
          latestPublishedAt: "2026-12-08T09:30:00.000Z"
        }
      ]
    },
    {
      repo: "neondatabase/neon-pkgs",
      url: "https://github.com/neondatabase/neon-pkgs",
      docsUrl: "https://neon.com",
      topic: "databases-storage",
      topicLabel: "Databases & Storage",
      summary: "Official Effect SDK and bindings for Neon serverless Postgres.",
      details: "Typed Effect services for Neon serverless Postgres branching, projects, and SQL queries.",
      packages: [
        {
          name: "@neon/effect",
          version: "0.6.0",
          effectRange: "^4.2.0",
          effectDepKind: "peer",
          latestPublishedAt: "2026-12-07T22:10:00.000Z"
        }
      ]
    },
    {
      repo: "cevr/effect-oxlint",
      url: "https://github.com/cevr/effect-oxlint",
      docsUrl: null,
      topic: "dev-tooling",
      topicLabel: "Dev Tooling",
      summary: "oxlint plugin enforcing Effect-specific lint rules and best practices.",
      details: "Fast static checks for Effect imports, generators, and schema patterns.",
      packages: [
        {
          name: "oxlint-plugin-effect",
          version: "0.5.0",
          effectRange: "^4.2.0",
          effectDepKind: "peer",
          latestPublishedAt: "2026-12-07T10:00:00.000Z"
        }
      ]
    }
  ]
}
