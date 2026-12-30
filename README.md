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

Latest verified main-branch build: [Run 52757572833 (#96)](https://github.com/foxyluauorg/BlendX3D/actions/runs/52757572833), commit `e79679872eb315244bc4927cc7026821818e1fe7` (30 December 2026).

- APK artifact: `18244106546` (17,371,216-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `599549cef2d4ef51fe4a02df870e43c0f20ef6d940d56b326ba999256d0c2dcd`.
- Source artifact: `18244141929` (69 files; 1,274,416 bytes).
- GitHub source artifact digest: `sha256:51b0fbd7c59f83661cf7053cf9d40ac94acc2f5f36362a272324b74b11460e24`.
- Startup diagnostics: `18242559565` (885,998-byte artifact ZIP; digest `sha256:ec2e26fb900ed942209d50ee58980d4767875690d12539cd4778ea7b3fd0762e`).
- The run completed all 23 workflow steps, including source validation, version-storage, atomic-autosave, native geometry/JNI, APK integrity/ABI, and Android startup/lifecycle checks. The extracted source was independently tested locally: 19 JavaScript bridge groups, version storage, atomic autosave, and MCP syntax all passed. The local native sanitizer script exceeded the 180-second execution limit during its ASan+UBSan build; the corresponding native CI step completed successfully.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its screenshot confirms the editor, scene collection, transform gizmo, properties, timeline, and autosave recovery banner are visible. System diagnostics report emulator RSS at capture of 232,092 KB for the app and 217,916 KB for the WebView renderer (450,008 KB combined). This is RSS, not PSS. These tests do **not** prove Filament rendering or semantic touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
