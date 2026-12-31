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

Latest verified main-branch build: [Run 52884273129 (#112)](https://github.com/foxyluauorg/BlendX3D/actions/runs/52884273129), commit `a439e5fa91d97eeafd4c1b875f6fd14cbec33011` (31 December 2026).

- APK artifact: `18297210350` (17,371,216-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `afe17b2ca9a4c3a4b589a1b18c9fcbe70f0b66893a046bb37a93bd138cb667e4`.
- Source artifact: `18296871506` (69 files; 1,274,416 bytes).
- GitHub source artifact digest: `sha256:b74f36b95bdbaeea9e06c6d21442a743e9716e5396a28388444700376fe0103c`.
- Startup diagnostics: `18297045806` (1,063,895-byte artifact ZIP; digest `sha256:daf56b078a7c7b239544c58b85e8b9903b581d6fd7ab503b09ca24afd5d4ad92`).
- Build #112 completed all 19 primary workflow steps. The bridge suite reported 19 groups passed; version-storage and atomic-autosave tests passed; native geometry reported 153 checks with 0 failures in both ASan+UBSan and optimized builds; JNI glue reported 25 checks with 0 failures.
- Emulator lifecycle PSS growth was 1,218 KB (baseline 89,635 KB; final 90,853 KB), below the 51,200 KB threshold. Startup logged `Low-memory viewport: true`; the intentional WebView renderer crash/recovery check also completed.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its screenshot confirms the editor, scene collection, transform gizmo, properties, and timeline are visible. These tests do **not** prove Filament rendering or semantic touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
