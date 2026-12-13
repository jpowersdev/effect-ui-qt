# Checklist

A small packing checklist that uses `@jpowersdev/effect-ui-qt` the way an app outside this
repository does: it imports the package by name, and gets stock NodeGui from npm, which
downloads its own Qt and qode.

![The checklist on Linux, macOS and Windows](../../docs/three-desktops.png)

```sh
npm install
npx qode main.ts     # opens the window
npx qode smoke.ts    # uses it as a person would, saves screenshots/, exits 0 on success
```

`.github/workflows/desktop.yml` runs `smoke.ts` on Linux, macOS and Windows for every change,
against the package built from that change, and keeps the screenshots as run artifacts.

## Packaging

```sh
npm run package   # a .dmg on macOS, an .exe installer on Windows, an AppImage on Linux, in build/
```

[Packaging](https://jpowersdev.github.io/effect-ui-qt/guides/packaging/) explains `packaging/`.
