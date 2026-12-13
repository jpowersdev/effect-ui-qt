import { defineConfig } from "vitest/config"

// Runs Qt-free play tests under plain Node (no qode, no --require @nodegui/nodegui)
// to verify barrel imports work out of the box in a default Vitest setup.
export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^@jpowersdev\/effect-ui-qt\/testing$/,
        replacement: new URL("src/testing/index.ts", import.meta.url).pathname
      },
      { find: /^@jpowersdev\/effect-ui-qt$/, replacement: new URL("src/index.ts", import.meta.url).pathname }
    ]
  },
  test: {
    include: ["test/**/*.play.test.ts"]
  }
})
