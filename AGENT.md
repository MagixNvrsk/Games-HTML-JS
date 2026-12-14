# BATTLE CITY 3D — Agent Guide

## Project purpose
Maintain the existing BATTLE CITY 3D game as one codebase that supports:
- Android phones/tablets in a WebView wrapper;
- Android TV devices and TV boxes in the same WebView wrapper;
- desktop browsers on Windows, macOS and Linux, including keyboard, mouse and gamepads.

The original game is HTML/CSS/JavaScript with Three.js bundled locally. Keep the game playable offline in the Android APK. Do not introduce a CDN dependency or request Android INTERNET permission for gameplay.

## Product-wide requirements

### 1. Device profiles
Implement and maintain clear runtime input/device profiles:
- **Touch/mobile:** touch-first UI and dynamic touch controls.
- **Android TV:** remote-first UI, focus navigation and no touch joystick.
- **Desktop:** keyboard/mouse plus complete Gamepad API support.
- **Hybrid:** allow touch and gamepad/keyboard inputs to coexist where practical.

Device detection must not rely only on viewport width. Use the Android bridge for Android TV when available, browser capabilities and explicit input events as appropriate. Avoid incorrectly classifying a desktop browser with a narrow window as a phone or TV.

### 2. Mobile touch joystick — redesign
Replace the current fixed/always-visible retro on-screen control pad with a modern, unobtrusive, touch-positioned virtual joystick:
- The joystick appears at the exact location where the player's movement finger first touches the gameplay area.
- Render a polished translucent circular base and movable thumb/knob, with subtle highlight, shadow and pressed/active state. It should visually match the game's dark/gold visual language.
- The joystick follows the originating pointer/finger; clamp the knob to a configurable radius and translate displacement into the existing tank direction controls.
- Use Pointer Events where supported, with a robust touch fallback if required by supported browsers/WebViews.
- Track pointerId/touch identifier. Ignore unrelated fingers for movement; always release movement on pointerup, pointercancel, touchcancel, blur, pause, game over, and scene transitions.
- Do not steal touches intended for menus, modal dialogs, editor controls, or other interactive UI.
- Support simultaneous movement and firing with a second finger. Fire control should be a modern contextual action button on the opposite side (or equivalent second-touch action), not require the movement finger to leave the joystick.
- In two-player touch mode, provide distinct touch zones/controls for both players without overlap; adapt to portrait/landscape and small screens.
- Avoid permanently occupying the screen when idle. Show joystick only while actively touched; optional brief fade-out after release is acceptable.
- Preserve accessibility/readability and avoid blocking important HUD content.
- Remove or replace obsolete fixed joystick markup/CSS/settings once the new control path is verified. Settings must describe actual behavior.

### 3. Android TV remote and focus navigation
- Provide full directional focus navigation through every usable home-menu control, settings, dialogs, pause/game-over panels, stage selection and editor UI.
- Focus must be visible, predictable, spatial/logical and never get trapped. Up/down/left/right should move between sensible neighboring controls; OK activates; Back/Escape closes the current layer or returns appropriately.
- Ensure focus is initialized when a screen/dialog opens and restored sensibly when it closes.
- Scroll focused controls into view where necessary; handle disabled/hidden controls.
- Keep touch controls hidden on TV and remove irrelevant touchscreen-only settings/options from the TV UI.
- Remove redundant fullscreen UI from Android TV if native immersive fullscreen already owns that behavior.
- Add concise on-screen TV remote instructions in help/tutorial and, where useful, during gameplay.
- Back behavior must be consistent: close dialog first, exit editor to menu, pause/resume or return from gameplay as appropriate; never unexpectedly quit the app when an in-game action is expected.

### 4. Remote input mapping / player assignment
- Fix the current two-player conflict where D-pad/Enter key events can be assigned to player 2 by the generic keyboard mapping.
- Introduce a TV-remote-specific input route so D-pad controls player 1 consistently and OK/fire behavior is deliberate.
- In two-player TV mode, recommend/use a separate gamepad for player 2; do not make the TV remote accidentally control player 2.
- Prevent duplicate keydown/repeat events and ensure keyup always releases directional movement.
- Keep keyboard controls on desktop unchanged unless a deliberate documented improvement is needed.

### 5. Gamepad support — desktop is mandatory
- Desktop browsers must fully support gamepads through the standard Gamepad API, not only Android WebView.
- Support common Xbox, PlayStation, Nintendo-compatible and generic HID controllers as far as browser mappings permit. Do not hard-code Xbox branding or assume one exact layout.
- Support at least two simultaneous gamepads, stable player assignment, connection/disconnection and reconnect handling.
- Provide a controller test/status panel that detects connected devices, shows player assignment and understandable button labels/hints. Use generic wording such as “Геймпады / Контроллеры”; only show a vendor-specific name when the browser provides one.
- Provide sensible default mappings for movement, fire, confirm, cancel and menu navigation; account for standard-mapped and non-standard-mapped devices.
- Handle analog sticks and D-pad with dead zones, hysteresis/repeat control and no stuck directions.
- Allow keyboard and gamepad input concurrently. Do not require a gamepad permission or external network.
- Explain browser/Gamepad API limitations in help rather than promising unsupported access.

### 6. TV and desktop layout
- Validate the home menu, settings, help, pause, editor, HUD, two-player split-screen and results panels at 720p, 1080p and 4K, plus common TV overscan-safe margins.
- Scale typography and controls for couch distance while preserving the game's visual identity.
- Ensure two-player HUD and stats never obscure the other player's half of the screen.
- Make dialogs/results large enough for their text, with responsive layouts and sensible scroll behavior.
- Keep keyboard focus styling visible on TV and desktop.

### 7. Adaptive graphics/performance
- Add graphics quality profiles (e.g. Low / Balanced / High / Auto) suitable for weaker TV boxes and desktop hardware.
- In Auto, use conservative device-aware defaults and/or measured frame-time feedback; do not claim a device can sustain a target FPS without measurement.
- Provide configurable render pixel-ratio/resolution cap, shadow/effect quality and optional expensive effects reduction where supported by the existing renderer.
- Avoid repeated allocations and expensive per-frame work. Preserve visual correctness when quality changes.
- Persist user preference locally and provide a safe fallback if WebGL capabilities are limited.
- Test WebGL and non-WebGL/fallback behavior; do not break the existing 2D mode.

### 8. Input lifecycle, audio and app behavior
- Test Android Back/Escape, focus loss, app pause/resume, controller disconnect and touch cancellation.
- Release all held inputs on every lifecycle transition.
- Verify audio starts/stops/resumes correctly under browser autoplay policies and TV remote interaction.
- Ensure the Android app remains offline and the desktop web build has no unnecessary external runtime dependencies.

## Implementation order
1. Keep this document updated before implementation; treat it as the source of truth.
2. Inspect current game input/UI architecture and identify existing functions to reuse before changing controls.
3. Implement mobile dynamic joystick and multi-touch fire; verify one-finger movement + second-finger fire and cancellation paths.
4. Implement desktop gamepad support and controller assignment/status; verify one and two controllers.
5. Implement TV focus navigation and TV-specific remote mapping; verify menus, dialogs, gameplay, Back and two-player behavior.
6. Finish responsive TV/desktop layouts, remote/controller hints and removal of irrelevant TV controls.
7. Implement adaptive graphics settings conservatively and benchmark on representative devices.
8. Run Android debug build and browser/manual test matrix. Report what was actually tested; never claim physical-device testing based only on a successful CI build.

## Acceptance checklist
- [ ] Phone: joystick appears at finger-down location, follows finger and disappears/releases cleanly.
- [ ] Phone: simultaneous joystick movement and fire with a second finger.
- [ ] Phone: two-player touch layout works in supported orientations without controls overlapping.
- [ ] Android TV: every menu/dialog can be operated with D-pad + OK + Back.
- [ ] Android TV: remote D-pad controls player 1 predictably in two-player mode.
- [ ] Android TV: separate gamepad can control player 2.
- [ ] Desktop: one gamepad works without setup; connection and disconnection are handled.
- [ ] Desktop: two gamepads can control two players independently.
- [ ] Desktop: keyboard and gamepad can be used concurrently.
- [ ] Controller labels/help are generic and mappings are understandable.
- [ ] 720p/1080p/4K layouts, HUD, results and overscan margins are checked.
- [ ] Graphics quality settings have safe defaults and do not break 2D/3D rendering.
- [ ] All held inputs release on pause, focus loss, cancellation and disconnect.
- [ ] Android build succeeds; offline behavior and absence of INTERNET permission are preserved.

## Engineering rules
- Prefer small, reviewable changes and reuse existing game logic rather than duplicating movement/fire logic.
- Keep desktop browser controls working while adding Android-specific behavior.
- Avoid regressions in the original game modes, editor, local save data and split-screen.
- Keep all bundled libraries/assets local for the Android APK.
- Update README/help text when user-facing controls change.
- In completion notes, list changed files, commit SHA, CI result and artifact link; clearly distinguish CI build success from real-device testing.


## Implementation progress (2026-12-14)
- [x] Replaced fixed touch direction pads with a dynamic floating joystick that appears at the initial touch point and follows the active pointer within a bounded radius.
- [x] Added separate fire buttons that support simultaneous movement + fire with two fingers; two-player touch zones use separate screen halves.
- [x] Added touch cancellation, pointer release, window blur and control-hide cleanup paths.
- [x] Changed visible controller labels from Xbox-specific to generic gamepad wording.
- [x] On Android TV, D-pad/OK/Space keyboard events are assigned to player 1; in two-player mode the first external gamepad is assigned to player 2.
- [x] Updated Android TV README with generic desktop controller and TV assignment guidance.
- [ ] Validate touch behavior on a physical phone, including simultaneous two-finger input and rotation.
- [ ] Validate desktop Gamepad API with one and two physical controllers (Xbox/PlayStation/generic).
- [x] Implement directional spatial focus navigation for TV home/menu/dialog controls, including sliders and selectors; TV D-pad + OK uses focused actions.
- [x] Hide redundant fullscreen and touch-only settings on Android TV; show TV-specific external-controller assignment labels.
- [ ] Finish controller assignment UI and validate all TV screens/focus restoration on a physical device.
- [ ] Complete responsive TV layouts for 720p/1080p/4K and overscan.
- [x] Add a Node.js syntax check for the embedded game JavaScript to the Android CI workflow.
- [ ] Run and inspect the latest Android CI build with the new syntax check; CI success does not replace device testing.
