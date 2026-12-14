---
title: "Packaging"
description: "Ship standalone macOS disk images, Windows installers, and Linux AppImages that run without Node."
sidebar:
  order: 10
---

When you're ready to distribute an app to people who don't have Node or Qt installed, you can package everything into a standalone desktop installer. The [Effect Universe example](https://github.com/jpowersdev/effect-ui-qt/tree/main/examples/effect-universe) includes a CMake project in its `packaging/` folder that you can copy into your app and adapt.

Because `esbuild` bundles only code, any runtime files your app reads from disk (such as icons, resolved relative to `import.meta.url`) reach the package only if they're listed in `CMakeLists.txt`. After copying `packaging/` into your app, update three things:

- Replace or remove the example's `icon.png` and `chevron-down.png` entries in `install(FILES …)` with your own runtime assets.
- Swap `packaging/icon.svg` for your app's icon.
- Adjust `Categories=Development;` in the Linux desktop entry if it belongs in another category.

Install your dependencies plus `esbuild` (`npm install --save-dev esbuild`), then run CMake and CPack from your app's root folder on the target OS:

```sh
cmake -S packaging -B build/cmake -DAPP_NAME="MyApp" -DAPP_ID="com.example.my-app" -DAPP_VERSION="0.1.0" -DAPP_ENTRY="main.ts"
cmake --build build/cmake --config Release
cpack -C Release --config build/cmake/CPackConfig.cmake -B build
```

Here's how the pieces fit together at build time and launch time:

1. `cmake --build` bundles your TypeScript entry into `main.mjs` with `esbuild`, copies NodeGui's native add-on next to it, and compiles a small C launcher (`launcher.c`).
2. `cpack` copies `qode` and Qt's libraries and plugins from `node_modules` using Qt's deployment tools, then writes the finished package to `build/`.
3. When someone opens your app, the launcher starts the bundled `qode` runtime on `main.mjs`, and the add-on loads the packaged Qt libraries.

| | macOS | Windows | Linux |
| --- | --- | --- | --- |
| Output | `.dmg` disk image (~57 MB) | NSIS `.exe` installer | `.AppImage` (~67 MB) |
| Runs on | macOS 13.5+ (matches build host architecture; CI builds on Apple silicon) | Windows x64 | x86_64, glibc 2.38+ (Ubuntu 24.04+, Debian 13+, Fedora 39+) |
| Build tools | Node 24, Xcode CLT, CMake 3.25+ | Node 24, Visual Studio C++ tools, CMake 3.25+, NSIS | Node 24, C/C++ toolchain (e.g. `build-essential`), CMake 4.2+, `patchelf`, `appimagetool` |

## macOS

The `.app` bundle is signed ad hoc, so you don't need an Apple Developer account to test or share builds.

:::note[Gatekeeper on first launch]
macOS quarantines apps downloaded through a browser, Mail, or AirDrop, and Gatekeeper blocks the first launch. Try to open the app once, then click **Open Anyway** in **System Settings → Privacy & Security**. Apps fetched with `curl`, `git`, `npm`, or Nix open without that step.
:::

## Windows

Users get a single installer with no console window flashing on startup (the launcher builds as a `WIN32` subsystem executable), and they don't need to install the Visual C++ redistributable separately — Qt's DLLs, plugins, and the MSVC runtime are bundled alongside `qode.exe`.

On the build machine, [NSIS](https://nsis.sourceforge.io/) must be on `PATH` (CI installs it with `choco install nsis`). Pass `-G ZIP` to `cpack` if you want a portable `.zip` archive instead of an installer.

## Linux

As with any app built with Qt's deployment tools, the AppImage bundles Qt itself and links against the host desktop's system libraries (such as OpenGL, EGL, fontconfig, GLib, D-Bus, xkbcommon, XCB, and Wayland's client libraries). Desktop environments already provide these; minimal containers need them installed.

Build on the oldest distribution you intend to support (a newer build host can raise the glibc requirement), and test the AppImage on your target desktops. Ubuntu 24.04's packaged CMake is too old for CPack's AppImage generator (which requires CMake 4.2+), so install CMake from [cmake.org](https://cmake.org/download/) and put [appimagetool](https://github.com/AppImage/appimagetool/releases) on your `PATH`. See the `package-linux` job in [`desktop.yml`](https://github.com/jpowersdev/effect-ui-qt/blob/main/.github/workflows/desktop.yml) for the exact build tools and container runtime libraries CI installs.

:::tip[Running without FUSE]
In environments without FUSE (such as Docker containers), run the AppImage with `APPIMAGE_EXTRACT_AND_RUN=1`.
:::
