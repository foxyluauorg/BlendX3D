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

Latest verified main-branch build: [Run 52652018009](https://github.com/foxyluauorg/BlendX3D/actions/runs/52652018009), commit `feda43599b8d3205440a58581b7449975d47367a`.

- APK artifact: `18200675542` (17,371,215-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `a5e6ccac85ed8e35ba88c00ce5c45d3cc24b19aa726e050f356cfd96b50b6317`.
- Repaired-source artifact: `18200107545` (69 files; 1,274,473 bytes).
- Startup diagnostics: `18200141658`.
- All 19 bridge groups, version-storage checks, atomic-autosave checks, native geometry/JNI CI tests, APK integrity/ABI checks, and emulator startup/lifecycle steps passed in this run.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its logs confirm low-memory mode, offline foreground/background cycles, process restart, and WebView renderer-termination handling. These tests do **not** prove Filament rendering or touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
