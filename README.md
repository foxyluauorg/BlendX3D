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

Latest verified main-branch build: [Run 53074176784 (#122)](https://github.com/foxyluauorg/BlendX3D/actions/runs/53074176784), commit `be14b83b1643f3a20226992961ce6f67bb1137e7` (1 January 2027 UTC).

- APK artifact: `18374882227` (17,371,214-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `0dded6752f41e2c8d52d4ac76f6defef3cabc34766f2a54a271c8824fa4cfabe`.
- Source artifact: `18374699654` (1,274,416-byte artifact ZIP; GitHub artifact digest `sha256:075baa6afbc33678ca89a67d31175ad027178435531657f2ab9a5269f213f622`).
- Startup diagnostics artifact: `18375575835` (790,423-byte artifact ZIP; GitHub artifact digest `sha256:f0fc24770bdaf23e53e73be8c58a371b690249018654080a70fd4da2e8ac899d`).
- Build #122 completed all 39 reported job steps successfully, including source validation, JavaScript bridge, version storage, atomic autosave, native geometry/JNI, APK compilation, APK integrity/ABI verification, and emulator startup/lifecycle/recovery.
- The downloaded source archive has 69 files and is byte-for-byte identical in extracted file contents to the Build #121 source archive; no application-source changes are present in Build #122.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its captured screenshot confirms the editor, selected cube, scene collection, transform controls, properties, and timeline are visible. The captured memory report records 89,371 KB total PSS and 234,152 KB total RSS. These tests do **not** prove Filament rendering or semantic touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
