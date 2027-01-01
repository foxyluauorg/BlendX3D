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

Latest verified main-branch build: [Run 53060239964 (#120)](https://github.com/foxyluauorg/BlendX3D/actions/runs/53060239964), commit `cabc52398e5ede5551d25bf1a14458630b1e31c8` (1 January 2027 UTC).

- APK artifact: `18369950392` (17,371,214-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `5a5a9ee8e0fce959491bb7ba6a3d4a479f6f3ea25392f125a4566bdcfa449535`.
- Source artifact: `18368913616` (1,274,416-byte artifact ZIP; 69 files).
- Source artifact ZIP SHA-256: `e3339618c3031973e86c183f1cf548a9bbc55eea1b735a869f83b120f35502dd`.
- Startup diagnostics artifact: `18369073829` (863,769-byte artifact ZIP; SHA-256 `bdcff1d275231648831d908d7599c6f66eca2ec609dc8e22e2be0775e6a56a1a`).
- Build #120 completed all 23 job steps successfully, including source validation, JavaScript bridge, version storage, atomic autosave, native geometry/JNI, APK compilation, APK integrity/ABI verification, and emulator startup/lifecycle/recovery.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its captured screenshot confirms the editor, selected cube, scene collection, transform controls, properties, and timeline are visible. The captured memory report records 89,781 KB total PSS and 234,508 KB total RSS. These tests do **not** prove Filament rendering or semantic touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
