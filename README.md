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

Latest verified main-branch build: [Run 53005557382 (#117)](https://github.com/foxyluauorg/BlendX3D/actions/runs/53005557382), commit `f0419994f56d1e428d3f8135083da091f00cdb17` (31 December 2026).

- APK artifact: `18347046677` (17,371,215-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `9d484376227eddc75822fd5551de537812f41a1c2f81ba3f41bd6f0cbb249015`.
- Source artifact: `18346362239` (69 files; 2,545,670 uncompressed bytes).
- Source artifact ZIP SHA-256: `c34572bb91ef251a659ce544712c8894c21ca1a74ed100ad5eaf1702679d6742`.
- Startup diagnostics artifact: `18346532615` (954,156-byte artifact ZIP; SHA-256 `20ddbfd42bce86bbc664348187183b7170e286792e1850cee71bc66a951a89e5`).
- Build #117 completed all 19 primary workflow steps. The JavaScript bridge, version-storage, atomic-autosave, native geometry/JNI, APK compilation, APK integrity/ABI verification and emulator stages all succeeded.
- The clean-boot emulator configuration (`-no-snapshot -wipe-data`) completed successfully. Startup logged `Low-memory viewport: true`; diagnostics captured the editor and an intentional WebView renderer termination/recovery. The archived `app-meminfo.txt` reports 89,903 KB TOTAL PSS at capture. The workflow's lifecycle threshold check passed; a separate before/after growth figure was not retained in the uploaded diagnostics.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its captured screenshot confirms the editor, selected cube, scene collection, transform controls, properties, and timeline are visible. These tests do **not** prove Filament rendering or semantic touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
