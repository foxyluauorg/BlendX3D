# BlendX3D Studio V3.1 Rust preview (hybrid)

HTML UI (`assets/index.html`, unchanged design) in a transparent WebView over a native **Filament** viewport
(Vulkan 1.1 when available and stable, else OpenGL ES 3). A hybrid Rust/C++ core handles native geometry. See [Rust migration](docs/RUST_MIGRATION.md).
The original Kotlin editor (`MainActivity`, OpenGL ES 2) is kept and reachable via the bridge command `openClassic`.

## Build
Install Rust 1.85.1 and the three Android targets described in [the migration guide](docs/RUST_MIGRATION.md).
* **GitHub Actions** (`.github/workflows/android.yml`): host tests -> `gradle :app:assembleDebug` -> artifacts
  `BlendX3D-debug-apk`, `gradle-wrapper-jar` (commit it to `gradle/wrapper/`), `build-reports` on failure.
* **Local**: JDK 17, Android SDK 35 + build-tools 35.0.0, NDK 27.0.12077973, CMake 3.22.1.
  `./gradlew :app:assembleDebug` (the launcher downloads the official wrapper jar on first use) or `gradle :app:assembleDebug` with Gradle 8.9.
* First build needs network for toolchains, meshoptimizer and Filament. Three.js is bundled in this archive.
  Offline: put `three.min.js` in `third_party/`, configure CMake with `-DBX_WITH_MESHOPT=OFF`, use a pre-populated Gradle cache.
* The editor assets are bundled for offline operation; INTERNET permission is retained for optional MCP integration.

## Tests (no Android needed)
    ./native_tests/run_tests.sh      # C++ core + JNI glue (mock jni.h), ASan/UBSan and -O2
    node web_tests/test_bridge.js    # HTML bridge against fake DOM/Three/native

## Fallback behaviour (never lose an object)
Native draws only objects that are supported, acknowledged by native, and not deforming. Skinned / rigged / morph /
textured / multi-material / custom-shader / unlit / instanced objects, rapidly deforming meshes and anything the native
side rejects stay on Three.js. If the native renderer fails (fatal event, repeated errors, silence) the whole viewport
returns to Three.js automatically. The "GPU" badge toggles manually; the "i" button shows FPS, memory and diagnostics.

See `docs/FILAMENT_API_REVIEW.md` for the unverified-API list.
