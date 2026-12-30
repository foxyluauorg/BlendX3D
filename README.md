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

Latest verified main-branch build: [Run 52692253716 (#89)](https://github.com/foxyluauorg/BlendX3D/actions/runs/52692253716), commit `df0d17c69008b30a9982ac4b3507db93a0247e85`.

- APK artifact: `18216068272` (17,371,215-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `a03e3daf39f2b645d8cec3032d7c6565653ca30e4032cda41fdc1a29e71978b4`.
- Repaired-source artifact: `18216632895` (69 files; 1,274,473 bytes).
- GitHub source artifact digest: `sha256:8742f6240798bf75391c926f37a38b439275508e01b9071062b0f1ce8fb16112`.
- Startup diagnostics: `18217485243`.
- The run's job completed all source validation, version-storage, atomic-autosave, native geometry/JNI, APK integrity/ABI, and Android startup/lifecycle steps successfully.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its logs confirm low-memory mode, offline foreground/background cycles, process restart, and WebView renderer-termination handling. The screenshot confirms the editor, scene collection, transform gizmo, properties, timeline, and autosave recovery banner are visible. These tests do **not** prove Filament rendering or touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
