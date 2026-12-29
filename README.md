# BlendX3D Studio

The Android project on `main` is present under `android-source/`. The older note claiming that this branch is only a placeholder is obsolete.

## Android app

- Hybrid mobile editor: bundled HTML/JavaScript UI in Android WebView with a native Filament viewport and C++ geometry core.
- The classic native Kotlin editor is retained.
- APK package: `com.blendx3d.studio`.
- Supported ABIs in the current Gradle configuration: `arm64-v8a`, `armeabi-v7a` (32-bit ARM), and `x86_64`.
- Minimum Android API: 26.
- The app is designed to work offline after installation; the build workflow supplies the Three.js asset and native dependencies.

## Build and verification

The push-triggered workflow is [Unpack and build Android APK](.github/workflows/build-existing.yml). It validates the checked-in Android source, applies the documented compatibility/reliability patches, runs JavaScript and native regression tests, compiles the debug APK, and runs an Android emulator startup smoke test.

The latest verified main-branch build is [run 52471466643](https://github.com/foxyluauorg/BlendX3D/actions/runs/52471466643), commit `1f0552a6f44cc8c230baf3510d2b0035805f1377`. Its APK artifact is `18123876969`, startup diagnostics are `18123163418`, and repaired-source artifact is `18122584094`. The source artifact contains 69 files. The APK includes `armeabi-v7a`, `arm64-v8a` and `x86_64` native libraries. Emulator startup reached the editor; the diagnostic screenshot shows the Three.js fallback because native GPU initialization was skipped in the emulator. Physical-device compatibility remains unverified.

The latest emulator memory capture reports approximately 82 MiB PSS for the app activity and 96 MiB PSS for its WebView renderer (about 178 MiB combined foreground PSS); the emulator has 2.42 GiB total RAM. This is not a low-RAM physical-device certification.

## Rust preview

The separate `rust-preview-phase1` branch contains an experimental Rust-backed engine and its own APK workflow. It is not the same source revision as the V3.1 Safe main-branch APK. Keep the branches separate until feature parity and device compatibility are verified.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets`: bundled editor UI and native bridge.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: source HTML installed by the main build workflow.
- `blendx3d-mcp.mjs`: MCP bridge source.
