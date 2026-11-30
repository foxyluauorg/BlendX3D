Milestone 1: HTML WebView launcher and separate original native editor. No shared scene, Filament, Vulkan, C++ or JNI integration yet. HTML export downloads are not wired to Android storage. CI downloads Three.js r128 before building; local builds must supply app/src/main/assets/three.min.js. External web requests are blocked. Android build and device behavior untested: no Gradle or SDK available in authoring environment. Original compiled output removed to avoid confusing old APK with new source. Inline JS syntax and manifest XML checked. Original native sources retained.

Milestone 2: Added C++17 area-weighted triangle vertex normals with bounded input validation, JNI entry point and Kotlin wrapper. Android Gradle CMake/NDK configuration and CI host test step added. Optimized and ASan/UBSan geometry tests passed; JNI shared library compiled against host JDK headers. Native normals are not yet connected to the editor or HTML. Filament, Vulkan, shared scene, native viewport, Android exports and APK compilation remain pending. No Android SDK/Gradle available locally. Existing editor retained.

Milestone 3: explicit Recalculate Normals uses bounded JNI bridge with Three.js fallback. Host JS mock and C++ tests passed. Android bridge and APK untested. Filament and Vulkan not integrated.

Milestone 4: Android document picker export for programmatic blob/data anchor downloads, 16 MiB cap. Existing browser fallback retained. Pending export lost on activity recreation; Android runtime and compilation unverified. Filament/Vulkan still pending.

Milestone 5: bounded scene metadata mirror, 500 ms polling, unchanged snapshot suppression. No native rendering or mesh payload synchronization. Kotlin uncompiled.

Milestone 6: CPU-side Kotlin mesh mirror with bounded vertex/index transfer, unchanged-payload suppression, removal and unsupported-object filtering. 30k vertices per mesh, 180k indices, 16 MiB native array budget, 1.5 second polling. JS mock tests and existing host tests passed. Kotlin/Android uncompiled; no GPU upload, Filament or Vulkan yet. JSON serialization overhead and device performance unmeasured.

## Milestone 7
Optional read-only OpenGL ES 3 preview consumes synchronized CPU meshes and camera/object matrices, caches GPU buffers, and leaves HTML editing intact. Uses fixed perspective and flat color; no Filament, Vulkan, lighting, native editing or verified Android build. Android preview is untested; host regression tests only.

## Milestone 8
Material metadata (base color, roughness, metalness) is mirrored and validated. GLES preview uses derivative-based flat normals and approximate directional diffuse/specular lighting. This is not a full PBR renderer; textures, material groups, shadows and environment lighting are unsupported. Filament/Vulkan not integrated. Android compilation and shader runtime remain unverified. Host JS and C++ tests passed.

## Milestone 9
OpenGL preview now uses direct-light Cook–Torrance shading (GGX distribution, Schlick Fresnel, Smith approximation), tone mapping and guarded normalization. Existing JS and C++ regression tests passed. Shader compilation and Android runtime are not verified. Filament, Vulkan, textures, shadows and environment lighting remain pending.

## Milestone 10 — Filament integration (source complete, NOT compiled, NO APK)

**Verification status (read this first).** The authoring sandbox had no Android SDK, NDK, Gradle, Kotlin compiler, JDK compiler or network access, so **no APK was built and none of the Kotlin was compiled**. The Kotlin (including every call into the Filament API) was written from memory of Filament 1.56 and has only been bracket-balance checked. Expect to fix some compile errors on first build. What *was* run and passes: C++ (ASan/UBSan), JNI glue via a host mock, an independent Node GLB validator, and all JS bridge tests (`sh tests/run-all.sh`).

### Implemented
| Feature | Where | Verified |
|---|---|---|
| Filament renderer | `filament/FilamentPreview.kt`, deps in `app/build.gradle.kts` | **No** (uncompiled) |
| Vulkan backend + OpenGL ES fallback | `filament/GpuBackend.kt` (Vulkan 1.1 feature check, exception fallback, crash-loop guard via persisted flag, manual toggle button) | **No** |
| Full PBR (base colour, metallic/roughness, normal, emissive, occlusion, alpha blend/mask, double-sided) | `cpp/glb.h` builds a glTF per object, rendered by Filament gltfio's built-in ubershader (no `matc` step) | GLB structure: **yes** (Node validator); rendering: **no** |
| Texture synchronization | `bx-texture-sync.js` (PNG, size-capped, roughness+metalness merged to glTF channels) → `TextureMirror.kt` → GLB | JS: **yes**; native decode: **no** |
| UVs / normals sync | `bx-mesh-sync.js` (v flipped for Three `flipY`, repeat/offset baked) | JS: **yes** |
| Real-time shadows | directional + spot shadow maps, PCF or VSM following the HTML shadow setting, per-object cast/receive | **No** |
| HDRI environment lighting | `cpp/ibl.h`: Radiance RGBE decode, equirect→cubemap, irradiance SH, GGX-prefiltered mips; procedural sky/ground IBL from HTML ambient/hemisphere lights when no HDRI is loaded | Maths on host: **yes** (uniform/gradient sky checks); GPU upload and cubemap orientation: **no** |
| Interactive native viewport | orbit / pinch-zoom / two-finger pan, tap-to-pick → selects the object in the HTML editor (`BX.select` hook), selected object tinted | **No** |
| Complete scene sync | camera + lens, meshes, PBR material, textures, lights (≤16), shadow/background settings, selection | JS: **yes**; Kotlin parsing: **no** |
| Mobile GPU/memory optimisation | `MemoryBudget.kt` LOW/MID/HIGH tiers (texture edge, IBL size, shadow map, buffer budgets), render-on-demand, dynamic resolution, FXAA/MSAA by tier, GLB CPU data released after upload, `onTrimMemory` drops HDRI | **No** (never profiled on a device) |
| Android APK compilation | CI workflow updated | **Not done here** |

### HTML changes (UI untouched)
Only three additive hooks in `index.html`: `BX.select=select;` after the `BX={...}` assignment, `bx-texture-sync.js` script tag, and the sync timers now pass `{scene,renderer,selected}` and call `BXSyncTextures` / define `BXSelectById`. The WebView is kept VISIBLE under the preview (hiding it makes `document.hidden` true and stops the sync timers).

### Known risks / things to check on device
1. Filament API names/signatures (version 1.56.0 pinned unverified — adjust to the newest published version if resolution fails).
2. Cubemap face orientation and SH sign convention follow GL/Filament conventions from memory; if reflections look mirrored or lighting is inverted, adjust `cubeDir` in `ibl.h`. `IBL_INTENSITY` and `LUX_PER_UNIT`/`LUMENS_PER_UNIT` are tunables.
3. Three.js light intensities are unitless; the photometric mapping is approximate, so the look will differ from the WebGL viewport.
4. Mirrored (negative-determinant) objects are rendered double-sided rather than winding-corrected.
5. Point-light shadows are not enabled; texture `ResourceLoader.loadResources` decodes synchronously (possible hitch with 2K textures).
6. Not supported natively: skinned/instanced/morph meshes (skipped, as before), fog, texture rotation, multi-material meshes (first material only), HDRI larger than 4096×2048.
