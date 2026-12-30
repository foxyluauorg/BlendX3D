# BlendX3D Studio V3.1 (hybrid)

The HTML editor UI (`app/src/main/assets/index.html`) runs in a transparent Android WebView above the native Filament viewport. The C++ geometry core is in `app/src/main/cpp`. The original Kotlin/OpenGL ES editor (`MainActivity`) remains available through the bridge command `openClassic`.

## Build

- GitHub Actions: `.github/workflows/build-existing.yml` validates the canonical editor asset, runs JavaScript and native regression tests, builds the debug APK, checks ZIP integrity and required native libraries, then runs an offline x86_64 Android emulator startup/lifecycle test.
- CI uses JDK 17, Gradle 8.10.2, Android SDK 35, NDK 27.0.12077973, and CMake 3.22.1.
- Local build: `gradle :app:assembleDebug --stacktrace --max-workers=2 --no-build-cache` with the matching Android toolchain installed.
- First-time dependency setup may require network access. After installation, the bundled editor and Three.js fallback support local offline editing. The manifest includes `INTERNET` permission for the optional remote MCP tunnel; normal local editing does not require network access.

## Tests

    bash native_tests/run_tests.sh
    node web_tests/test_bridge.js
    node web_tests/test_version_storage.js
    node web_tests/test_atomic_autosave.js

The CI emulator is x86_64 and deliberately skips native Filament initialization, using the Three.js fallback. Its startup and lifecycle checks do not certify physical ARM32 GPU rendering or semantic touch-modeling behavior.

## Fallback behaviour

Native draws only objects that are supported, acknowledged by native, and not deforming. Skinned, rigged, morph, textured, multi-material, custom-shader, unlit, instanced, rapidly deforming, and rejected objects remain on Three.js. If the native renderer fails, the viewport falls back to Three.js. The GPU badge toggles the renderer; the diagnostics button reports FPS, memory, backend and topology.

See `docs/FILAMENT_API_REVIEW.md` for the unverified API list.