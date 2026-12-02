// babel-preset-expo runs Flow's type stripper on every file, which rejects
// TypeScript's `declare` class fields (Effect UI uses them), so TypeScript's
// own stripper runs first on .ts files.
module.exports = (api) => {
  api.cache(true)
  const preset = require.resolve("babel-preset-expo", { paths: [require.resolve("expo/package.json")] })
  return {
    presets: [preset],
    overrides: [{
      test: (file) => file !== undefined && file.endsWith(".ts"),
      plugins: [[
        require.resolve("@babel/plugin-transform-typescript", { paths: [preset] }),
        { allowDeclareFields: true, allowNamespaces: true }
      ]]
    }]
  }
}
