# BATTLE CITY 3D — Android TV

Android wrapper for the existing **BATTLE CITY 3D** browser game.

## Design
- Native Android Activity hosts the game in a full-screen WebView.
- The original game HTML/CSS/JavaScript is kept intact except that the Three.js CDN reference is replaced with a bundled local script.
- Three.js **r149 / 0.149.0** is stored at `app/src/main/assets/game/vendor/three.min.js`.
- The WebView uses local APK assets, JavaScript and DOM storage. The manifest intentionally declares **no INTERNET permission**.
- The launcher is available to both standard Android launchers and Android TV launchers.

## TV controls
- D-pad: navigate menus and control the tank.
- OK / Enter: confirm menu actions; fire while playing.
- Back / B: send Escape (pause / close dialogs).
- X / R1: fire.
- Bluetooth and USB gamepads remain available to the game's Gamepad API when supported by the device WebView.

## Build
Requires JDK 17, Android SDK platform 35 and Gradle 8.9:

```bash
gradle assembleDebug
```

APK: `app/build/outputs/apk/debug/app-debug.apk`

A GitHub Actions workflow builds the debug APK and publishes it as an artifact.

## Offline verification
The app has no INTERNET permission, the HTML references Three.js through a relative local path, and no external game assets are referenced by the original HTML. WebView local storage keeps scores and settings on the device.
