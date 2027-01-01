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

Latest verified main-branch build: [Run 53099164243 (#125)](https://github.com/foxyluauorg/BlendX3D/actions/runs/53099164243), commit `1e4354b44bfdb60d004eda7fc77c290737c42641` (1 January 2027 UTC).

- APK artifact: `18385602066` (17,371,218-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `a6ea18dba78cf206a49cd4eb7733574c5c662fd41ea8000bbf3714b40b82875d`.
- Source artifact: `18385920421` (1,274,416-byte ZIP; GitHub artifact digest `sha256:e4b43d30f10e1ab3c1dfe268da37c57842b8f06deef3c844da5b36b31b0d0b5a`).
- Startup diagnostics artifact: `18385762455` (783,559-byte ZIP; GitHub artifact digest `sha256:90adf982b46e297de5cef010ff396185b0d74745c92901a904b76e0bd1319623`).
- Build #125 completed all 39 reported job steps successfully, including source validation, JavaScript bridge, version storage, atomic autosave, native geometry/JNI, APK compilation, APK integrity/ABI verification, and emulator startup/lifecycle/recovery.
- The source artifact contains 69 files (2,545,670 uncompressed bytes) and is byte-for-byte identical in extracted file contents to Build #124. Build #125 contains no application-source changes; it is a new successful build of the same source.
- Independent checks on the downloaded source: 19 JavaScript bridge groups, version-storage regression, and atomic-autosave rollback/retry/backup-rotation/deduplication tests passed. Optimized native geometry passed 153 checks; JNI glue passed 25 checks. The combined local sanitizer script exceeded the local execution limit during its ASan/UBSan compile; the GitHub Actions native/JNI stage passed.

The emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its captured screenshot confirms the editor, selected cube, scene collection, transform controls, properties, and timeline are visible. The captured memory report records 89,593 KB total PSS and 234,260 KB total RSS. The renderer-recovery diagnostics record a deliberate WebView renderer termination followed by the app's renderer-termination handler and subsequent activity startup. These tests do **not** prove Filament rendering or semantic touch-modeling behavior on physical ARM32 hardware. Physical-device GPU rendering, semantic touch selection/transforms, project save/reload, and document import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
