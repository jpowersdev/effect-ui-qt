import { defineConfig } from "vitest/config"

// Runs Qt-free play tests under plain Node (no qode, no --require @nodegui/nodegui)
// to verify barrel imports work out of the box in a default Vitest setup.
export default defineConfig({
  test: {
    include: ["test/**/*.play.test.ts"]
  }
})
