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

Latest verified main-branch build: [Run 52777608118 (#98)](https://github.com/foxyluauorg/BlendX3D/actions/runs/52777608118), commit `eaba4b51f38e885229bdcdb79f2349cda5bdb337` (30 December 2026).

- APK artifact: `18252836200` (17,371,216-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `c4af2b30e14d1225756c935f7a652d95763394ef3b0b5fba9209e204cce5881c`.
- Source artifact: `18250564594` (69 files; 1,274,416 bytes).
- GitHub source artifact digest: `sha256:506a64f6ac1a8e7147935bfb7772147398d58eb485fdb79e879598e71d6a45bf`.
- Startup diagnostics: `18252338548` (802,418-byte artifact ZIP; digest `sha256:c5d907228f5fa61be0f3ddc8d8f528e1ef235b3e02e940bce8cf10b886e348ba`).
- The run completed all 23 workflow steps, including source validation, version-storage, atomic-autosave, native geometry/JNI, APK integrity/ABI, and Android startup/lifecycle checks. The extracted source was independently tested locally: 19 JavaScript bridge groups, version storage, atomic autosave, MCP syntax, ASan+UBSan (153 checks), optimized C++ (153 checks), and JNI glue (25 checks) all passed.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its screenshot confirms the editor, scene collection, transform gizmo, properties, timeline, and autosave recovery banner are visible. System diagnostics report emulator RSS at capture of 230,784 KB for the app and 217,660 KB for the WebView renderer (448,444 KB combined); PSS was 82,261 KB and 93,582 KB respectively (175,843 KB combined). These tests do **not** prove Filament rendering or semantic touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
