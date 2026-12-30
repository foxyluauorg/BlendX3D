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

Latest verified main-branch build: [Run 52738069217 (#94)](https://github.com/foxyluauorg/BlendX3D/actions/runs/52738069217), commit `3c8cb673c92eaa9e3bdb559574a59f24208faf51` (30 December 2026).

- APK artifact: `18236660087` (17,371,210-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `d415383dfb2be6070003c54f5bbb374b48a1ee9520ee0a11bd0f9728971a3738`.
- Source artifact: `18235971469` (69 files; 1,274,416 bytes).
- GitHub source artifact digest: `sha256:f4f9202dda80793b0b9565b75cc6c77a370fc0d26fb83a642ed47928aa2b0263`.
- Startup diagnostics: `18235028810` (735,388 bytes; digest `sha256:3120b01af631ca31017ab5a7a2905caae7a321dbfa00e04868829096002a4798`).
- The run completed all 23 workflow steps, including source validation, version-storage, atomic-autosave, native geometry/JNI, APK integrity/ABI, and Android startup/lifecycle checks. The extracted source was independently tested locally: 19 JavaScript bridge groups, version storage, atomic autosave, 153 ASan/UBSan checks, 153 optimized C++ checks, and 25 JNI checks all passed.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its screenshot confirms the editor, scene collection, transform gizmo, properties, timeline, and autosave recovery banner are visible. System diagnostics report 2.53 GB total RAM; process PSS at capture was 81,956 KB for the app and 92,743 KB for the WebView renderer (174,699 KB combined). These tests do **not** prove Filament rendering or semantic touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
