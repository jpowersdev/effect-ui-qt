---
title: "Packaging"
description: "Ship an app as a macOS disk image, a Windows installer, or a Linux AppImage, that runs without Node."
sidebar:
  order: 10
---

The [Effect Universe example](https://github.com/jpowersdev/effect-ui-qt/tree/main/examples/effect-universe) packages itself with
the CMake project in its `packaging` folder. Copy that folder into an app to use it. From the app's folder, after
`npm install --save-dev esbuild`:

```sh
cmake -S packaging -B build/cmake -DAPP_NAME="Effect Universe" -DAPP_ENTRY=main.ts
cmake --build build/cmake --config Release
cpack -C Release --config build/cmake/CPackConfig.cmake -B build
```

It bundles the app into one file with esbuild, adds qode and a small launcher that runs it, copies in Qt with Qt's
own deployment tools, and packages it with CPack. Qt and qode come from NodeGui's install in `node_modules`.
`APP_ID` and `APP_VERSION` set the bundle identifier and version.

|             | macOS                                              | Windows                                                | Linux                                                               |
| ----------- | -------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------- |
| Package     | An app in a disk image, about 57 MB                | An NSIS `.exe` installer                               | An AppImage, about 67 MB                                            |
| Runs on     | macOS 13.5 or later                                | Windows x64                                            | x86_64 with glibc 2.38: Ubuntu 24.04, Debian 13, Fedora 39 or later |
| Build needs | Node 24, Xcode's command-line tools and CMake 3.25 | Node 24, Visual Studio C++ build tools, CMake 3.25, NSIS | Node 24, CMake 4.2, patchelf and appimagetool                       |

## macOS

The app is signed ad hoc, which needs no Apple account. Gatekeeper blocks it the first time it's opened after a
download from a browser, Mail or AirDrop: open it once, then choose **Open Anyway** in System Settings, under
Privacy & Security. Apps installed with `curl`, `git`, `npm` or Nix open without that step.

## Windows

The launcher builds as a `WIN32` subsystem executable so no console window flashes when the user opens the app.
`qt_deploy_runtime_dependencies` copies Qt's DLLs and plugins next to `qode.exe`, and `InstallRequiredSystemLibraries`
includes the MSVC runtime DLLs. CPack uses [NSIS](https://nsis.sourceforge.io/) to build the `.exe` installer (pass
`-G ZIP` to `cpack` for a portable zip instead).

## Linux

As with any app built with Qt's deployment tools, the AppImage bundles Qt and uses the desktop's system libraries:
OpenGL, fontconfig, GLib, D-Bus, xkbcommon and Wayland's. A desktop has them; a container needs them installed.

Ubuntu 24.04's CMake is too old for CPack's AppImage generator, so install CMake from
[cmake.org](https://cmake.org/download/), and
[appimagetool](https://github.com/AppImage/appimagetool/releases) on the `PATH`. The example's `desktop.yml` job
lists the packages the build machine needs.

Where there's no FUSE to mount the AppImage, such as in a container, set `APPIMAGE_EXTRACT_AND_RUN=1`.
