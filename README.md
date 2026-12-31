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

Latest verified main-branch build: [Run 52962737530 (#114)](https://github.com/foxyluauorg/BlendX3D/actions/runs/52962737530), commit `08cd388379d8200b2a6886f6d9571bc0ea352cc1` (31 December 2026).

- APK artifact: `18330000630` (17,371,215-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `536dc6acc9a49ae9a26d86825dc3e10e21116a65351326307f1b2a3caf826135`.
- Source artifact: `18329610423` (69 files; 2,545,670 uncompressed bytes).
- Source artifact ZIP SHA-256: `f6b24a79ceef31276219168fe2e330ae4369a7ff4528242912e32c27a6ff71b4`.
- Startup diagnostics artifact: `18329112126` (878,353-byte artifact ZIP; SHA-256 `447e318bc3571efb5a113667366930c157034d1379e3c2a7f0e6c9a4ad97686c`).
- Build #114 completed all 19 primary workflow steps. The bridge suite, version-storage and atomic-autosave tests passed; native geometry reported 153 checks with 0 failures in both ASan+UBSan and optimized builds; JNI glue reported 25 checks with 0 failures.
- Emulator lifecycle PSS growth was 825 KB (baseline 90,125 KB; final 90,950 KB), below the 51,200 KB threshold. Startup logged `Low-memory viewport: true`; the intentional WebView renderer crash/recovery check also completed.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its captured screenshot confirms the editor, selected cube, scene collection, transform controls, properties, and timeline are visible. These tests do **not** prove Filament rendering or semantic touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
