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

The latest verified main-branch build is [run 52499248763](https://github.com/foxyluauorg/BlendX3D/actions/runs/52499248763), commit `b58c238cb51d2e2bc044e9003fdfd5b5ec8b5dfe`. Its APK artifact is `18135942220`, startup diagnostics are `18135977015`, and repaired-source artifact is `18134378189`. The source artifact contains 69 files. The APK includes `armeabi-v7a`, `arm64-v8a` and `x86_64` native libraries. The Actions job completed successfully: Gradle build and Android emulator startup smoke test passed. The Android export path now rejects overlapping exports, opens document output in explicit write/truncate mode, and handles picker launch failures. Emulator startup reached the editor, but native GPU initialization was skipped and the diagnostic reports the Three.js fallback; physical-device compatibility remains unverified.

The latest emulator memory capture is approximately 82 MiB PSS for the app activity and 94 MiB PSS for its WebView renderer (about 176 MiB combined foreground PSS). This is an emulator measurement, not a low-RAM physical-device certification. WebView renderer termination currently closes the activity and asks the user to reopen it; automatic in-session restoration after renderer death has not been demonstrated.

## Rust preview

The separate `rust-preview-phase1` branch contains an experimental Rust-backed engine and its own APK workflow. It is not the same source revision as the V3.1 Safe main-branch APK. Keep the branches separate until feature parity and device compatibility are verified.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets`: bundled editor UI and native bridge.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: source HTML installed by the main build workflow.
- `blendx3d-mcp.mjs`: MCP bridge source.
