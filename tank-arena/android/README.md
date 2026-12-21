# TANK ARENA — Android / Android TV wrapper

This is a separate native Android shell around the existing offline HTML5 game. It does not replace the browser build or the original root-level HTML game.

## Build

The app targets Android 5.0+ (minSdk 21) and targetSdk 35. Build requires JDK 17, Android SDK platform 35, Build Tools 35.0.0 and Gradle 8.9.

From this directory:

```sh
gradle :app:verifyTankArenaAssets
gradle :app:assembleDebug
```

APK: `app/build/outputs/apk/debug/app-debug.apk`.

Cleartext HTTP is disabled in the Android manifest. The Gradle sync task copies the runtime entry point, CSS, JavaScript, level registry, level scripts and optional TAM1 model assets into the APK. The GLB editor and its Three.js import bundle are deliberately not packaged in this first player build.

## Offline and WebView behavior

- Game loads from AndroidX `WebViewAssetLoader` at `https://appassets.androidplatform.net/assets/index.html`.
- No INTERNET permission is declared; game assets and TAM1 files must be bundled locally.
- JavaScript, DOM storage and hardware-accelerated WebGL are enabled.
- File URL access, content URL access and mixed content are disabled.
- Activity is landscape, immersive and keeps the screen awake.
- Both normal Android launcher and Android TV Leanback launcher categories are declared.

## TV remote and controller mapping

- D-pad: navigate menus; during a match, arrow keys are routed to the existing player movement/aim controls.
- Center / A: confirm in menus; fire during a match.
- B / Android Back: close the current panel / pause; press Back twice to exit.
- X: optics; Y: cycle camera.
- Start: pause or start the match.

A standard Bluetooth/USB gamepad may additionally be exposed by the WebView Gamepad API. The native key mapping is a fallback for TV remotes and controllers surfaced as Android key events.

## Current validation boundary

The Android CI workflow compiles the APK and verifies required offline assets are packaged. This does not prove WebGL works on every TV chipset or WebView provider. Physical Android TV testing remains required for GPU compatibility, frame rate, controller key layouts, sleep/resume and audio behavior.


## Emulator smoke test

The Android CI workflow also runs `app:connectedDebugAndroidTest` on an API 35 Google APIs emulator. The emulator action installs its own system image; CI preinstalls only the compile SDK and build tools, then enables KVM acceleration. `OfflineWebViewSmokeTest` verifies that the appassets origin serves the game, bootstrap initializes, the world canvas has WebGL or software rendering, and D-pad / Start / B keys navigate, start, pause and resume. This is a software-emulator smoke test, not physical Android TV validation.
