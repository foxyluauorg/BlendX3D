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

Latest verified main-branch build: [Run 53156703281 (#139)](https://github.com/foxyluauorg/BlendX3D/actions/runs/53156703281), commit `1a3eafe4060d2b30ca5e056bb349ce0f31d89730` (1 January 2027 UTC).

- APK artifact: `18408409520` (17,371,217-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `67c87f1ed37f16fea4af63689355ac07e9ce8a4405b8a215dc8f9e845f5c3c41`.
- Repaired source artifact: `18408907077` (1,278,992-byte ZIP; artifact digest `sha256:dd8a209241f35a172e91d8efbb0910b2da38dce4ef346d2334b417335821085f`).
- Startup diagnostics artifact: `18409156059` (794,966-byte ZIP; artifact digest `sha256:20bfe3bc5c2885f2b0f6b9924a1e9e1c1409174225be56692036b9b5d91c8bb3`).
- Build #139 completed all 39 reported job steps successfully, including source validation, JavaScript bridge and touch selection/translation/plane movement/rotation/scale regressions, version storage, atomic autosave, native geometry/JNI, APK compilation, ABI verification, and emulator startup/lifecycle/recovery.
- Independent local checks on the downloaded source passed: 19 JavaScript bridge groups; semantic touch selection; move-gizmo coordinate changes; plane-mode X/Z movement preserving height; touch rotation and uniform scaling; version-storage and atomic-autosave regressions. Native tests passed in CI.
- Emulator memory report: 89,547 KB total PSS, 234,232 KB total RSS, zero swap, one WebView. Startup screenshot shows the editor, selected cube, scene collection, transform controls, properties and timeline.
- The x86_64 emulator reports `Native GPU skipped: low-memory device, emulator or interrupted startup` and uses the Three.js fallback. This does **not** prove native Filament rendering or physical ARM32 operation. Plane-mode movement is now covered by a source-level regression, but physical-device GPU rendering, project save/reload after real touch edits, and physical import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge, touch and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
