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

Latest verified main-branch build: [Run 52767082130 (#97)](https://github.com/foxyluauorg/BlendX3D/actions/runs/52767082130), commit `92eb7bd51456c8017bc518e8435216e07e7b088e` (30 December 2026).

- APK artifact: `18246814041` (17,371,216-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `9cf6c577839acac0f39674489ef479664283994d4ae34ddecbe6889f2e7d2502`.
- Source artifact: `18246124796` (69 files; 1,274,416 bytes).
- GitHub source artifact digest: `sha256:b9a5f65a441824c872fda7c3933ba1149530e98bbc0ce3dce3f95c1bf23c09a3`.
- Startup diagnostics: `18248795207` (755,454-byte artifact ZIP; digest `sha256:fa174c30754211d3243da6f3cfba8da0fa686d6450ba7fbe01f844ab865d64dc`).
- The run completed all 23 workflow steps, including source validation, version-storage, atomic-autosave, native geometry/JNI, APK integrity/ABI, and Android startup/lifecycle checks. The extracted source was independently tested locally: 19 JavaScript bridge groups, version storage, atomic autosave, and MCP syntax all passed. The local native sanitizer script exceeded the 180-second execution limit during its ASan+UBSan build; the corresponding native CI step completed successfully.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its screenshot confirms the editor, scene collection, transform gizmo, properties, timeline, and autosave recovery banner are visible. System diagnostics report emulator RSS at capture of 231,060 KB for the app and 220,100 KB for the WebView renderer (451,160 KB combined); PSS was 82,117 KB and 95,481 KB respectively (177,598 KB combined). These tests do **not** prove Filament rendering or semantic touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
