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

Latest verified main-branch build: [Run 52728950307 (#93)](https://github.com/foxyluauorg/BlendX3D/actions/runs/52728950307), commit `7f9fa7096a3757724f2d3c6e9e57b19f1edd6128` (30 December 2026).

- APK artifact: `18231987031` (17,371,214-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `f14b33dc0791bf497adee4da8656a8005f9b46d3d273bc16805ea85ce4fbfed8`.
- Source artifact: `18231492462` (69 files; 1,274,416 bytes).
- GitHub source artifact digest: `sha256:8f2cade6d36bc4aef68c034bd321736d182f629bbf9010f2cdea83881232a388`.
- Startup diagnostics: `18232003472` (677,148 bytes; digest `sha256:2729d234343a91c91f3d52f63d890fa5dfe53efc1da77c2c83ba0d5d6fba5454`).
- The run completed source validation, version-storage, atomic-autosave, native geometry/JNI, APK integrity/ABI, and Android startup/lifecycle steps successfully. The extracted source was independently tested locally: 19 JavaScript bridge groups, version storage, atomic autosave, 153 ASan/UBSan checks, 153 optimized C++ checks, and 25 JNI checks all passed.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its screenshot confirms the editor, scene collection, transform gizmo, properties, timeline, and autosave recovery banner are visible. System diagnostics report 2.53 GB total RAM; process PSS at capture was 82,092 KB for the app and 97,802 KB for the WebView renderer. These tests do **not** prove Filament rendering or semantic touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
