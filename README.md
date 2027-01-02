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

Latest verified main-branch build: [Run 53288794833 (#153)](https://github.com/foxyluauorg/BlendX3D/actions/runs/53288794833), commit `2383c206472a0c58d5a2afa69652e9a20f746e19` (2 January 2027 UTC).

- APK artifact: `18461283915` (17,371,215-byte artifact ZIP; extracted APK 26,161,314 bytes).
- Extracted APK SHA-256: `4a4565d28a1aa093cc4f594153acafbc6b739715117d526179228c4cd0d7a640`.
- Source artifact: `18462780024` (1,278,992-byte ZIP; artifact digest `sha256:d2a93c840935380718f4ea6708e57bb064017b3c4b80cd2020e7a4ed2342b781`).
- Startup diagnostics artifact: `18462271571` (851,829-byte ZIP; artifact digest `sha256:ab61ec4347cf7104975a9a53bc02a9b6433f7b518166f2d7c305b12793d1d214`).
- Build #153's build job completed successfully. Source validation, version/atomic-autosave checks, native geometry/JNI tests, APK compilation, ABI verification, offline emulator lifecycle, memory guard, renderer termination, ADB recovery, and relaunch all passed.
- Independent local checks on the downloaded source passed all seven JavaScript test files: 19 bridge groups, touch selection, axis translation, plane movement, rotation/scale, version storage, and atomic autosave.
- The local ASan/UBSan and optimized geometry tests each passed 153 checks. The local JNI compilation exceeded the available execution window; the GitHub Actions native geometry/JNI stage passed.
- APK artifact ZIP and extracted APK ZIP integrity passed locally; extracted APK SHA-256 matches the value above. Required `libbxcore.so`, `libfilament-jni.so`, and `libgltfio-jni.so` are present for `armeabi-v7a`, `arm64-v8a`, and `x86_64`.
- Emulator memory report: 89,819 KB total PSS, 234,692 KB total RSS, zero swap. Startup logs report `Low-memory viewport: true`. The exported crash buffer has no confirmed normal-startup fatal exception; the logged WebView renderer termination is the deliberate recovery test.
- The x86_64 emulator screenshot shows the editor viewport, selected cube, scene collection, properties, timeline, and autosave recovery prompt. It reports `GPU: unavailable (Three.js)`; this does **not** prove native Filament rendering or physical ARM32 operation.
- The deliberate WebView crash is followed by the logged renderer-termination callback and ADB recovery. This is an intentional recovery test, not a normal startup crash.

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
