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

## Milestone 11 — Unified application (source complete, NOT compiled, NO APK)

**Verification status (read this first).** Same sandbox limits as Milestone 10: no Android SDK/NDK, Gradle, Kotlin compiler or network. **No APK was built and none of the Kotlin was compiled** (`HybridActivity.kt`, `NativeBridge.kt`, the edited `FilamentPreview.kt`, `MeshMirror.kt`; Filament calls are from memory of 1.56). Kotlin was only bracket-balance checked. What *was* run and passes (`sh tests/run-all.sh`, log in `tests/last-run.log`): C++ geometry/render tests, JNI glue (host mock, ASan/UBSan), GLB validator, and all JS tests including the new `tests/native-integration.js` (viewport layout, scene sync with stable ids, native command routing, mask/ack, per-frame fast path). All 65 inline `<script>` blocks of `index.html` and every asset `.js` parse.

### What is now one application
* **One screen.** `HybridActivity` is the only activity (manifest: `MainActivity` removed). Both buttons ("Open native Studio editor", "Toggle native GPU preview") are gone; the WebView fills the whole window (immersive, cut-out aware). The old native editor is no longer built or reachable.
* **One viewport.** The Filament surface is created at start-up (Vulkan 1.1 when present, OpenGL ES otherwise; crash-loop guard kept) and placed *under* a transparent WebView at the rectangle of the HTML viewport (`#vpframe`). JS reports that rectangle on resize / panel change / rotation (`BXNativeBridge.viewport`); the native projection is the Three.js projection cropped to that rectangle, so native pixels and HTML overlays coincide. If Filament cannot start, the bridge is not exposed and the HTML renderer simply keeps drawing everything.
* **One input layer.** All touch/mouse handling (orbit, pan, zoom, pick, box select, gizmos, mesh editing) stays in the HTML viewport. The native view has no touch handling and sits below the WebView, so it cannot block menus, overlays or touch controls (`FilamentPreview`: orbit/pick code removed).
* **One scene.** The HTML scene is the only authoritative scene state. The id of an object is its Three.js uuid everywhere (scene snapshot, mesh payload, texture keys, acknowledgements, per-frame deltas). Data flows one way (HTML -> Kotlin -> Filament); native never writes selection/transform state back, so there are no sync loops. (The previous native->HTML `onSelect` path was removed with the native touch handling.)
* **Handover without double drawing or holes.** Three.js still draws background, grid, gizmos, selection and edit overlays. A mesh is drawn by native only after native *acknowledges* its exact geometry signature (`BXMeshMirror.putTagged` -> Filament -> `BXNative._ack`); only then Three.js replaces that mesh by an alpha-0, depth-writing "hole" for that frame so native pixels show through with correct occlusion against grid/gizmos. Anything native cannot or has not drawn yet stays Three.js: wireframe / flat / x-ray shading, transparent or alpha-tested or back-side or multi-material meshes, non-PBR materials, skinned / instanced / morph meshes, >30k-vertex meshes, meshes whose textures are not uploaded yet, and all offscreen renders (screenshot, thumbnails, Render Image use `BXFull`). On pause / surface loss native sends an empty ack table and Three.js takes everything back immediately.
* **Per-frame fast path** (`BXNativeBridge.frame`): camera matrix, cropped projection (so orthographic cameras work), and changed object transforms / visibility are pushed every frame only when they changed. Slow-path metadata (materials, lights, env) runs every 120 ms while native is active and only sends on change; geometry is re-serialised only when its signature (geometry uuid + attribute serial/version + uv transform) changes (previously every payload was rebuilt and compared every 1.5 s).
* **Command router.** `BXNative.exec(name,args)` -> `NativeBridge.command` -> Kotlin -> C++. Implemented commands: `native.caps`, `geometry.normals` (C++, used by Recalculate Normals; JS fallback kept), `hdri.pick`, `hdri.clear`, `viewport.stats`. HDRI is reachable from the existing Render menu ("Load HDRI environment…", "Clear HDRI environment"); no other HTML UI was changed.
* **Bug found in the original sources.** `BX`/`objs` are top-level `let` bindings, so `window.BX` is `undefined`; the original 500 ms scene-sync timer was guarded by `window.BX && ...` and could never run. Sync now reads them through a read-only `window.BXHost` accessor (deliberately not `window.BX`, which would have switched on dormant right-mouse fly-camera code at line ~2215).

### Status of the requested integration list (honest)
| Area | Status |
|---|---|
| Object/Edit modes, vertex/edge/face selection, extrude/bevel/inset/subdivision, modifiers, sculpting, box select, gizmos, orbit/pan/zoom/touch | **HTML implementations, unchanged and authoritative.** Native Kotlin editing engines (`EditableMesh`, `MeshOperations`, `ModifierStack`, `SculptEngine`, `GeometryNodes`, `PhysicsEngine`, ...) are **not connected**: they use a different mesh model (n-gon face lists) and different algorithms than the HTML tools, so swapping them in would change results and could not be tested here. Their sources are parked, not deleted, in `legacy-native-editor/` (outside the Gradle build). |
| Materials, textures, PBR, lights, shadows, HDRI, camera | **Native rendering** (Filament glTF PBR, shadows, IBL/HDRI) driven by the HTML scene; untested on device. Look differs from WebGL (photometric light mapping). |
| Animation / timeline / armatures / geometry nodes / physics | Run in HTML; native follows the resulting transforms every frame. Skinned/morph meshes are drawn by Three.js. |
| Import / export / project save-load / undo-redo / autosave | HTML + existing Android document-picker export, unchanged; native follows via sync. |
| Offline | No network use at runtime (all requests except bundled assets are blocked); Three.js is bundled at build time. |

### Remaining limitations
1. **Not compiled / not run on a device** - expect first-build Kotlin/Filament API fixes; nothing about performance, thermal or memory behaviour is measured.
2. Seam risk: silhouette pixels are anti-aliased by two pipelines; thin fringes, or one-frame lag between a native update and the hole, are possible. Material colour/roughness edits reach native after <= ~120 ms plus asset rebuild.
3. Gradient world backgrounds / HDRI background are drawn by Three.js only (native shows the HDRI as lighting).
4. Native-side selection tint was removed (HTML draws selection).
5. Multi-material meshes, fog, texture rotation, mirrored-object winding correction: as in Milestone 10.
6. `three.min.js` is not in the repo (downloaded by CI); a local build must supply it.
7. Orientation is still `sensorLandscape` (unchanged from before); layout re-sync on resize/rotation is tested only with mocks.
