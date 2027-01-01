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

Latest verified main-branch build: [Run 53092701192 (#124)](https://github.com/foxyluauorg/BlendX3D/actions/runs/53092701192), commit `f52afebbd57027baea481f4a69b685cbb3dc9baf` (1 January 2027 UTC).

- APK artifact: `18382932214` (17,371,218-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `e918c8e7c1c948361584f77d74503b0b50b42f61cea3740b1d610058cf59f568`.
- Source artifact: `18382911718` (1,274,416-byte artifact ZIP; GitHub artifact digest `sha256:519b5b17b898359f590c9b97d166f410d2ae391b3bd6395a384a322fdbb46e2b`).
- Startup diagnostics artifact: `18383282471` (818,025-byte artifact ZIP; GitHub artifact digest `sha256:0397d517eae1abcf17a52de927f9b3d995e402f5731181fa03d718bc54260420`).
- Build #124 completed all 39 reported job steps successfully, including source validation, JavaScript bridge, version storage, atomic autosave, native geometry/JNI, APK compilation, APK integrity/ABI verification, and emulator startup/lifecycle/recovery.
- The source artifact has 69 files (2,545,670 uncompressed bytes) and is byte-for-byte identical in extracted file contents to Build #123. Build #124 contains no application-source changes; it is a new successful build of the same source.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its captured screenshot confirms the editor, selected cube, scene collection, transform controls, properties, and timeline are visible. The captured memory report records 89,550 KB total PSS and 233,768 KB total RSS. The renderer-recovery diagnostics record a deliberate WebView renderer termination (Chromium code 5) followed by the app's renderer-termination handler and subsequent activity startup. These tests do **not** prove Filament rendering or semantic touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
