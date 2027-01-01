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

Latest verified main-branch build: [Run 53081271123 (#123)](https://github.com/foxyluauorg/BlendX3D/actions/runs/53081271123), commit `43025c9bd250faf30de857b0d55c582f0babcc6b` (1 January 2027 UTC).

- APK artifact: `18377453247` (17,371,216-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `a837617cb60a9b412953e86c6a90474a0d2865ba23f866358f7c0818292fbcea`.
- Source artifact: `18377459737` (1,274,416-byte artifact ZIP; GitHub artifact digest `sha256:e63365bd02b899d617509967414e3434bbafe12aeaa4ebb6cc599e427a0e0699`).
- Startup diagnostics artifact: `18378256579` (956,259-byte artifact ZIP; GitHub artifact digest `sha256:e8d5be494655bb2e2d0863991bdad821ce9a65bc3dc9f6144a1b82443d9bc152`).
- Build #123 completed all 39 reported job steps successfully, including source validation, JavaScript bridge, version storage, atomic autosave, native geometry/JNI, APK compilation, APK integrity/ABI verification, and emulator startup/lifecycle/recovery.
- The downloaded source archive has 69 files and is byte-for-byte identical in extracted file contents to the preceding Build #123 source archive retrieved in this session; this run introduced no application-source changes.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its captured screenshot confirms the editor, selected cube, scene collection, transform controls, properties, and timeline are visible. The captured memory report records 89,371 KB total PSS and 234,152 KB total RSS. These tests do **not** prove Filament rendering or semantic touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
