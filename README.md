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

Latest verified main-branch build: [Run 53178812039 (#141)](https://github.com/foxyluauorg/BlendX3D/actions/runs/53178812039), commit `27aeca3a669bde84816d221c86c864e6a77f2183` (1 January 2027 UTC).

- APK artifact: `18416334286` (17,371,215-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `dcf155caea388c7666c849a1b01073c04a95e6f28b0395fea3f152f34bcc1307`.
- Repaired source artifact: `18416359753` (1,278,992-byte ZIP; artifact digest `sha256:b9639f69be1f27473f0cc3c58280ff7f2cf470b2d50cc58015ace5d837aeec0b`).
- Startup diagnostics artifact: `18416244677` (906,679-byte ZIP; artifact digest `sha256:5352e1cee8541c031d599a137df0d299cc3cd117b8ec9b347e444f53b8d25134`).
- Build #140 completed all 39 reported job steps successfully, including source validation, JavaScript bridge and touch selection/translation/plane movement/rotation/scale regressions, version storage, atomic autosave, native geometry/JNI, APK compilation, ABI verification, and emulator startup/lifecycle/recovery.
- Independent local checks on the downloaded source passed: 19 JavaScript bridge groups; semantic touch selection; move-gizmo coordinate changes; plane-mode X/Z movement preserving height; touch rotation and uniform scaling; version-storage and atomic-autosave regressions. Native tests passed in CI.
- Emulator memory report: 84,086 KB total PSS, 234,672 KB total RSS, zero swap, one WebView. Startup screenshot shows the editor, selected cube, scene collection, transform controls, properties and timeline.
- The x86_64 emulator reports `Native GPU skipped: low-memory device, emulator or interrupted startup` and uses the Three.js fallback. This does **not** prove native Filament rendering or physical ARM32 operation. Plane-mode movement is now covered by a source-level regression, but physical-device GPU rendering, project save/reload after real touch edits, and physical import/export remain release-certification work.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge, touch and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
