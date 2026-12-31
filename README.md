# BlendX3D Studio

The Android project on `main` is under `android-source/`.

## Android app

- Hybrid editor: bundled HTML/JavaScript UI in Android WebView with a native Filament viewport and C++ geometry core.
- The original Kotlin editor remains available through the bridge.
- Package: `com.blendx3d.studio`; minimum Android API 26.
- ABIs: `arm64-v8a`, `armeabi-v7a` (32-bit ARM), and `x86_64`.
- The editor and bundled Three.js fallback run offline after installation. The manifest includes INTERNET permission for the optional remote MCP tunnel; normal local editing does not require a network connection.

## Build and verification

The push-triggered workflow is [Unpack and build Android APK](.github/workflows/build-existing.yml). It validates the checked-in Android source and canonical editor asset, runs JavaScript and native regression tests, compiles the debug APK without Gradle build-cache reuse, verifies APK ZIP integrity and required native libraries for all three ABIs, then runs an offline Android emulator startup/lifecycle test.

Latest verified main-branch build: [Run 53014981492 (#118)](https://github.com/foxyluauorg/BlendX3D/actions/runs/53014981492), commit `7f392a87c38d1ecbb939b32c6cc64a5336f991f6` (31 December 2026).

- APK artifact: `18349389142` (17,371,218-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `ce6f75ebaa99c62af03a9552a23255b0171ae3df21afea0a445e9003efd2642a`.
- Source artifact: `18350423247` (1,274,416-byte artifact ZIP; 69 files).
- Source artifact ZIP SHA-256: `d0440ac46364dfafc84d527b8f56ec0a232f382ca26665243dbce2795dea12e5`.
- Startup diagnostics artifact: `18349608725` (999,539-byte artifact ZIP; SHA-256 `52a69adc0285296d0a2ff569fa84650d0d0a98a885e16ebff88b1d0b7ac49b75`).
- Build #118 completed all 19 primary workflow steps: source validation, JavaScript bridge, version storage, atomic autosave, native geometry/JNI, APK compilation, APK integrity/ABI verification, and emulator startup/lifecycle/recovery.
- The clean-boot emulator configuration (`-no-snapshot -wipe-data`) completed successfully. The emulator is x86_64 and uses the Three.js fallback; it does not validate native Filament on physical ARM32. Physical semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its captured screenshot confirms the editor, selected cube, scene collection, transform controls, properties, and timeline are visible. These tests do **not** prove Filament rendering or semantic touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
