# BlendX3D Rust preview — phase 3

Based on the V3.1 CI/offline source archive. This is an incremental native
engine migration, not a new editor or a complete rewrite.

## Native execution paths

The Android CMake build defaults to Rust enabled. Kotlin still loads
`libbxcore.so`. JNI marshals existing arrays; the Rust static library handles:

- Polygon topology analysis (triangles, quads, N-gons, edge counts, orientation,
  connected components, Euler characteristic, closed/manifold flags).
- Triangle topology and spatial-grid vertex welding.
- Column-major frustum / AABB visibility.
- Nearest ray/triangle intersection.
- Indexed triangles, triangle soup and polygon triangulation by projected ear clipping.
- Area-weighted normals, crease splitting and GLB 2.0 mesh encoding with PBR factors.
- Vertex fetch remapping after the optional meshoptimizer cache pass.

The two native GLB calls use Rust by default. JNI copies output synchronously
into the existing cache. The editor's separate web export paths are unchanged.
Simple polygons without holes are supported. Invalid polygons may fail to
triangulate. Very large polygons and meshes need on-device memory profiling.

No Rust dependency crates are needed. The C ABI uses caller-owned buffers and
checked slice lengths; the caller must ensure pointers are valid and outputs do
not alias inputs. Allocation failure in Rust may abort; no claim of complete
memory safety for the remaining JNI/C++ code is made. The Rust culling pass is
single-threaded initially, so benchmark it against the existing parallel C++
implementation before claiming a performance gain.

The meshoptimizer cache pass, renderer (Filament/Three.js),
project format, Kotlin and HTML UI remain unchanged. The C++ implementations
are retained as a build-time rollback. New Rust builds report
`NativeGeometry.hasRust == true`. Invalid non-finite geometry is rejected by
Rust; extremely large weld-cell coordinates also return an error.

## Build

Requirements: Rust 1.85.1, Cargo, JDK 17, Gradle 8.9, Android SDK 35,
NDK 27.0.12077973, CMake 3.22.1.

```sh
rustup toolchain install 1.85.1 --profile minimal
rustup override set 1.85.1
rustup target add aarch64-linux-android armv7-linux-androideabi x86_64-linux-android
bash native_tests/run_rust_tests.sh
gradle :app:assembleDebug
```

The native Rust static library is built for each Android ABI by CMake and
linked into the existing JNI shared library. The app needs no Rust runtime
installation. The Rust-only core build is dependency-free and works offline
after the toolchain and target standard libraries are installed. The complete
Android build still needs cached Gradle/Filament/meshoptimizer dependencies.

Rollback: `gradle :app:assembleDebug -PbxRust=false` (C++ implementation).
The source archive keeps the original UI and bundled Three.js dependency.

## Verification gates

The standalone Rust tests and Rust-linked JNI mock are in
`native_tests/run_rust_tests.sh`. The GitHub Android workflow runs both,
then builds all three ABIs and performs its existing emulator startup check.
Do not call the preview stable until the actual Rust APK compiles, starts and
passes low-memory device interaction, offline editing and recovery tests.

## Next migration phases

1. Editable mesh operations, sculpting, modifiers and undo/redo.
2. Asset and project IO, animation and rigging algorithms.
3. Evaluate a native Rust graphics/UI stack only after parity is demonstrated.

## Classic editor integration

The classic Kotlin editor uses Rust for per-face extrusion and inset positions,
draw/grab/inflate/smooth/crease deformation, and smoothstep interpolation of two
transform keys. Kotlin still handles selection, new faces and UVs, brush symmetry,
key lookup, and undo. Classic mode uses the existing Kotlin algorithms if the
Rust path is disabled or returns null. The WebView has independent editing tools.
The debug startup test now checks extrusion and triangle GLB creation too.

Run bash native_tests/run_rust_tests.sh with Rust, Python 3 and a C++17 compiler.
The independent GLB check decodes the JNI output using Python's standard library.
