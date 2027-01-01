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

Latest verified main-branch build: [Run 53143037121 (#134)](https://github.com/foxyluauorg/BlendX3D/actions/runs/53143037121), commit `97a88e3f414c4a4777d6b6c1ce9814330e5b55a5` (1 January 2027 UTC).

- APK artifact: `18403267868` (17,371,210-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `80fbac9f4c04cada27509cbd0bb747679711d7aa1d8b4f9c3eeb1cc2c418847d`.
- Source artifact: `18403795056` (1,277,948-byte ZIP; GitHub artifact digest `sha256:e29cdfa42a7ec8ef82c48dbdc808f8b42b1c79d1c094e840005ee2343425f76b`).
- Startup diagnostics artifact: `18403491366` (796,834-byte ZIP; GitHub artifact digest `sha256:bcb723bfab6e6a3f516b35bab0f7644cd641ff5b1dd3be146fb416af9283893a`).
- Build #134 completed all 39 reported job steps successfully, including source validation, JavaScript bridge and touch selection/translation/rotation/scale regressions, version storage, atomic autosave, native geometry/JNI, APK compilation, ABI verification, and emulator startup/lifecycle/recovery.
- The source artifact contains 72 files (2,552,795 uncompressed bytes). Independent local checks passed: 19 JavaScript bridge groups; semantic touch selection; move-gizmo coordinate changes; touch rotation and uniform scaling; version-storage and atomic-autosave regressions; 153 ASan/UBSan geometry checks and 153 optimized geometry checks. The GitHub Actions JNI stage passed 25 checks; the local JNI command exceeded this environment's execution limit.
- The x86_64 emulator deliberately uses the Three.js fallback rather than native Filament. The startup screenshot shows the editor, selected cube, scene collection, transform controls, properties and timeline. The memory report records 89,453 KB total PSS and 233,728 KB total RSS. Renderer-recovery diagnostics record a deliberate WebView renderer termination and subsequent recovery. These tests do **not** prove native Filament rendering or physical ARM32 operation. Plane-mode movement, physical-device GPU rendering, project save/reload after real touch edits, and physical import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
