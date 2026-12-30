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

Latest verified main-branch build: [Run 52660586945 (#86)](https://github.com/foxyluauorg/BlendX3D/actions/runs/52660586945), commit `a879ab975bcae7eed21df88443cd769a8a48ada0`.

- APK artifact: `18203612049` (17,371,214-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `07b68fb66d1eba51e9c4d7c9437980b51ee1af7c4036858e3e788a61ccae6649`.
- Repaired-source artifact: `18202239438` (69 files; 1,274,473 bytes).
- Source ZIP SHA-256: `820bbe4ddfceb52ae800b40cf3ef9e11a3d830e6d1320475127db99e8e87998b`.
- Startup diagnostics: `18204680028`.
- All 19 bridge groups, version-storage checks, atomic-autosave checks, 153 sanitizer geometry checks, 153 optimized geometry checks, 25 JNI checks, APK integrity/ABI checks, and emulator startup/lifecycle steps passed in this run.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its logs confirm low-memory mode, offline foreground/background cycles, process restart, and WebView renderer-termination handling. These tests do **not** prove Filament rendering or touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
