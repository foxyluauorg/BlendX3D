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

Latest verified main-branch build: [Run 53163412882 (#140)](https://github.com/foxyluauorg/BlendX3D/actions/runs/53163412882), commit `fd77134887e43f3ccc9b02457aa9473a5ff2629e` (1 January 2027 UTC).

- APK artifact: `18411936301` (17,371,216-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `8c4788d35cd6bb1b33fe7fddcda57c6b92130d0309828f1e008d6675ff3e6f6f`.
- Repaired source artifact: `18411021957` (1,278,992-byte ZIP; artifact digest `sha256:31eaa571c38140cbe6224ff6abc385dd47272b235bb76860cf7857243c3f0d77`).
- Startup diagnostics artifact: `18411473269` (787,008-byte ZIP; artifact digest `sha256:05f4ab39a5d43b3f7ff21b1512201cc328a04a1de9e48a0a0e998c2c76299d79`).
- Build #140 completed all 39 reported job steps successfully, including source validation, JavaScript bridge and touch selection/translation/plane movement/rotation/scale regressions, version storage, atomic autosave, native geometry/JNI, APK compilation, ABI verification, and emulator startup/lifecycle/recovery.
- Independent local checks on the downloaded source passed: 19 JavaScript bridge groups; semantic touch selection; move-gizmo coordinate changes; plane-mode X/Z movement preserving height; touch rotation and uniform scaling; version-storage and atomic-autosave regressions. Native tests passed in CI.
- Emulator memory report: 89,453 KB total PSS, 233,728 KB total RSS, zero swap, one WebView. Startup screenshot shows the editor, selected cube, scene collection, transform controls, properties and timeline.
- The x86_64 emulator reports `Native GPU skipped: low-memory device, emulator or interrupted startup` and uses the Three.js fallback. This does **not** prove native Filament rendering or physical ARM32 operation. Plane-mode movement is now covered by a source-level regression, but physical-device GPU rendering, project save/reload after real touch edits, and physical import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge, touch and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
