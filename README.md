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

Latest verified main-branch build: [Run 53214986191 (#145)](https://github.com/foxyluauorg/BlendX3D/actions/runs/53214986191), commit `c90b6eca12d4ef2982930f4e94401eb6cab219a8` (2 January 2027 UTC).

- APK artifact: `18432440525` (17,371,216-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `4ad49d9f1d9e31a394f0aee5373d0d53be8391220e317d0907506e4e88981ca7`.
- Source artifact: `18432365157` (1,278,992-byte ZIP; artifact digest `sha256:208a71ba2ad593b631a765a349df944358cd45793fc3392b1a0bd882d31e1d2e`).
- Startup diagnostics artifact: `18432500208` (1,044,697-byte ZIP; artifact digest `sha256:41cf75a1e5b820712b6fd8e844addb2e601c5a2b847b2709c2b8ce8c7b6bc64d`).
- Build #145 completed all 39 reported job steps successfully, including source validation, storage checks, native geometry/JNI regressions, APK compilation, ABI verification, offline emulator startup/lifecycle, ten resume cycles, memory-growth guard, deliberate WebView renderer termination, ADB recovery, and application relaunch.
- Independent local checks on the downloaded source passed: 19 JavaScript bridge groups; touch selection; move-gizmo axis translation; plane-mode X/Z movement preserving height; touch rotation and uniform scaling; version-storage checks; atomic-autosave rollback/retry/backup-rotation/deduplication.
- APK ZIP integrity passed locally; the extracted APK SHA-256 matches the value above.
- Emulator memory report: 89,739 KB total PSS, 234,136 KB total RSS, zero swap. Startup logs report `Low-memory viewport: true`. The exported crash buffer contains no `FATAL EXCEPTION` or `Fatal signal` marker.
- The x86_64 emulator uses the Three.js fallback (`GPU: unavailable` / native GPU skipped). This does **not** prove native Filament rendering or physical ARM32 operation. The deliberate WebView crash is followed by the logged renderer-termination callback and ADB recovery; it is a recovery test, not a normal startup crash.
- Local native ASan/UBSan geometry tests passed 153 checks. A second local optimized native build exceeded this session's execution time limit; the complete GitHub Actions native stage passed.

## Physical-device release gate

Do not label this build a stable physical mobile release until the following are recorded on a real `armeabi-v7a` Android device:

1. Install and cold-start with Wi-Fi/mobile data disabled; record Android version, ABI, RAM class, and device model.
2. Confirm whether Filament initializes. If it fails, confirm the Three.js fallback remains interactive and log the exact native error.
3. Create/select an object and perform axis move, plane move, rotation, and scale through touch input.
4. Save after those edits, force-stop the process, relaunch offline, and verify the transforms and scene reload exactly.
5. Import and export a representative GLB/OBJ file and reopen the exported file.
6. Repeat cold-start/edit/save/reload cycles under memory pressure; capture logcat and PSS before/after.

No physical ARM32 device result is currently recorded. Emulator success is not a substitute for this gate.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets/index.html`: canonical bundled editor UI.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge, touch and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: root editor source checked against the canonical Android asset by CI.
- `blendx3d-mcp.mjs`: optional MCP bridge source.

The experimental Rust preview remains on its separate `rust-preview-phase1` branch and is not the V3.1 Safe APK.
