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

Latest verified main-branch build: [Run 53067292317 (#121)](https://github.com/foxyluauorg/BlendX3D/actions/runs/53067292317), commit `89d683989fb5e13aacc1c3ba4e022c838af26ad0` (1 January 2027 UTC).

- APK artifact: `18372735936` (17,371,211-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `81239076c6db741e03963931d1df296294ab0cc8d5ee5b688c2372520b1c3fca`.
- Source artifact: `18372347383` (1,274,416-byte artifact ZIP; SHA-256 `90fe8e7ec87d9ab64b71cc8f6ca802673153650e75473364cbcfc7d025fc7541`).
- Startup diagnostics artifact: `18371979873` (1,013,844-byte artifact ZIP; SHA-256 `0f1f326045838b6f5a8561868a45f23be46c8364c2df410f252d948aef958fe1`).
- Build #121 completed all 39 reported job steps successfully, including source validation, JavaScript bridge, version storage, atomic autosave, native geometry/JNI, APK compilation, APK integrity/ABI verification, and emulator startup/lifecycle/recovery.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its captured screenshot confirms the editor, selected cube, scene collection, transform controls, properties, and timeline are visible. The captured memory report records 89,892 KB total PSS and 234,900 KB total RSS. These tests do **not** prove Filament rendering or semantic touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.
## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
