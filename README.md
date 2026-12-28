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

The push-triggered workflow is [Unpack and build Android APK](.github/workflows/build-existing.yml). It validates the checked-in Android source, applies the documented compatibility/reliability patches, runs JavaScript and native regression tests, compiles the debug APK, and runs an Android emulator smoke/endurance/offline/renderer-recovery test.

The most recent successful main-branch build at the time of this update is run [52334197996](https://github.com/foxyluauorg/BlendX3D/actions/runs/49599511899), commit `9125e387f3426aafa329b8f8b85fca44c0d4c4d6`. Its APK and repaired-source artifacts are available from that run's Actions artifacts. The repaired-source packaging step excludes nested ZIP files so the artifact contains the project tree directly.

## Rust preview

The separate `rust-preview-phase1` branch contains an experimental Rust-backed engine and its own APK workflow. It is not the same source revision as the V3.1 Safe main-branch APK. Keep the branches separate until feature parity and device compatibility are verified.

## Source layout

- `android-source/app`: Android application, Kotlin UI/bridge, Filament viewport and C++ core.
- `android-source/app/src/main/assets`: bundled editor UI and native bridge.
- `android-source/native_tests`: C++/JNI regression tests.
- `android-source/web_tests`: JavaScript bridge and storage regression tests.
- `BlendX3D-V3_1-Phase39.html`: source HTML installed by the main build workflow.
- `blendx3d-mcp.mjs`: MCP bridge source.
