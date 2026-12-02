{
  description = "effect-ui-qt: a Qt 6 (NodeGui) host for Effect UI";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs = { self, nixpkgs }:
    let
      systems = [ "x86_64-linux" ];
      forAll = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
    in
    {
      packages = forAll (pkgs: {
        # NodeGui's Node fork. It ships as a generic-Linux binary that expects
        # /lib64/ld-linux-x86-64.so.2, so patch it to run on NixOS without nix-ld.
        # Keep the version in step with @nodegui/nodegui's @nodegui/qode dependency.
        qode = pkgs.stdenv.mkDerivation rec {
          pname = "qode";
          version = "24.12.0-rc19";
          src = pkgs.fetchurl {
            url = "https://github.com/nodegui/qodejs/releases/download/v${version}-qode/v${version}-qode-linux-x64.tar.gz";
            hash = "sha256-E+bWv203xvJ5LGcurY6x6YsjAaNbLucsXIWKB1c6G7A=";
          };
          sourceRoot = ".";
          nativeBuildInputs = [ pkgs.autoPatchelfHook ];
          buildInputs = [ pkgs.glib pkgs.stdenv.cc.cc.lib ];
          dontStrip = true;
          installPhase = ''
            install -Dm755 qode $out/bin/qode
          '';
        };
      });

      devShells = forAll (pkgs:
        let
          qt = pkgs.qt6;
          kde = pkgs.kdePackages;
          # Only plugins built against this Qt: the session's QT_PLUGIN_PATH points
          # at the system's Qt, which may be a different build.
          qtPlugins = [
            qt.qtbase
            qt.qtsvg
            qt.qtwayland
            kde.breeze # the Breeze widget style
            kde.plasma-integration # Plasma's platform theme (colors, fonts, icons, dialogs)
          ];
        in
        {
          default = pkgs.mkShell {
            packages = [
              pkgs.nodejs_24
              pkgs.pnpm
              pkgs.cmake
              pkgs.pkg-config
              pkgs.gnumake
              self.packages.${pkgs.stdenv.hostPlatform.system}.qode
            ];
            buildInputs = [ qt.qtbase qt.qtsvg qt.qtwayland ];
            dontWrapQtApps = true;

            # NodeGui's cmake build reads QT_INSTALL_DIR in place of its downloaded Qt.
            QT_INSTALL_DIR = "${qt.qtbase}";
            QT_PLUGIN_PATH = pkgs.lib.makeSearchPath qt.qtbase.qtPluginPrefix qtPlugins;
            QML2_IMPORT_PATH = "";
            NIXPKGS_QT6_QML_IMPORT_PATH = "";

            shellHook = ''
              # pnpm scripts put node_modules/.bin first, where NodeGui's `qode` wrapper
              # expects a downloaded binary, so they run this one via $QODE.
              export QODE="$(command -v qode)"
            '';
          };

          # `nix develop .#android`: builds and runs the Expo app in
          # examples/tasks/expo. androidenv needs the Android SDK license
          # accepted, which `android_sdk.accept_license` does.
          android =
            let
              system = pkgs.stdenv.hostPlatform.system;
              apkgs = import nixpkgs {
                inherit system;
                config = { allowUnfree = true; android_sdk.accept_license = true; };
              };
              # What React Native 0.88 and Expo 58 build with. The SDK is
              # read-only in the store, so Gradle can't fetch what's missing.
              sdk = (apkgs.androidenv.composeAndroidPackages {
                platformVersions = [ "36" "37.0" ];
                buildToolsVersions = [ "36.0.0" "37.0.0" ];
                includeNDK = true;
                ndkVersions = [ "27.1.12297006" ];
                cmakeVersions = [ "3.22.1" ];
              }).androidsdk;
              # The emulator and an Android 16 (API 36) image: the newest
              # images nixpkgs has. A build for API 37 runs on it.
              emulatorSdk = (apkgs.androidenv.composeAndroidPackages {
                platformVersions = [ "36" ];
                includeEmulator = true;
                includeSystemImages = true;
                systemImageTypes = [ "google_apis" ];
                abiVersions = [ "x86_64" ];
              }).androidsdk;
              androidHome = "${sdk}/libexec/android-sdk";
            in
            pkgs.mkShell {
              packages = [
                pkgs.nodejs_24
                pkgs.pnpm
                apkgs.jdk17
                sdk
                emulatorSdk
              ];
              ANDROID_HOME = androidHome;
              ANDROID_SDK_ROOT = androidHome;
              ANDROID_EMULATOR_SDK = "${emulatorSdk}/libexec/android-sdk";
              JAVA_HOME = apkgs.jdk17.home;
              # Gradle downloads a generic-Linux aapt2; use the SDK's, which
              # nixpkgs patched to run on NixOS.
              GRADLE_OPTS = "-Dorg.gradle.project.android.aapt2FromMavenOverride=${androidHome}/build-tools/37.0.0/aapt2";
            };
        });
    };
}
