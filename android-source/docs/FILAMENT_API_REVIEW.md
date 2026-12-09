# Filament 1.56.4 API review (written from knowledge of the Java API; NOT compiled here)

No Android SDK, Gradle, network or Filament artifacts exist in the authoring environment, so none of the calls below could
be compiled. They were reviewed against the Filament Java API as remembered; the **first CI build is the real test**.
Mitigations used: only long-stable calls; option objects always constructed fresh (never read back through getters);
every call path guarded so a failure ends in `onFatal` -> automatic Three.js fallback instead of a crash.

| Call (FilamentViewport.kt) | Confidence | Notes |
|---|---|---|
| `Filament.init()`, `Gltfio.init()` | high | Load filament-jni / gltfio-jni |
| `Engine.create(Engine.Backend.VULKAN / OPENGL)` | high | static factory; Vulkan wrapped in try/catch + crash flag |
| `createRenderer/Scene/View`, `createCamera(entity)` | high | `createCamera(int)` returns Camera since 1.9 |
| `View.MultiSampleAntiAliasingOptions()` (`enabled`, `sampleCount`) | medium-high | assigned via `view.multiSampleAntiAliasingOptions =` |
| `View.DynamicResolutionOptions()` (`enabled`, `minScale`, `maxScale`, `quality`) | medium | **first suspect if `minScale`/`maxScale` type errors appear** |
| `Renderer.FrameRateOptions()` (`interval`) + `setFrameRateOptions` | medium | |
| `Renderer.ClearOptions()` (`clear`, `clearColor`) + `clearOptions =` | medium-high | |
| `view.antiAliasing = View.AntiAliasing.FXAA/NONE`, `setShadowingEnabled` | high | |
| `LightManager.Builder(DIRECTIONAL)...build(engine, entity)` | high | |
| `IndirectLight.Builder().irradiance(1, floatArray).intensity()` | high | band-1 constant ambient |
| `camera.setModelMatrix(FloatArray)`, `setCustomProjection(DoubleArray, near, far)` | high | |
| `UbershaderProvider(engine)`, `AssetLoader(engine, provider, EntityManager.get())` | high | |
| `assetLoader.createAsset(ByteBuffer)` (direct buffer), `ResourceLoader(engine).loadResources(asset)` | high | GLB with embedded BIN needs no async loading |
| `asset.releaseSourceData()`, `asset.entities`, `asset.root`, `scene.addEntities(IntArray)` | high | |
| `transformManager.getInstance(root)` / `setTransform(inst, FloatArray)` | high | |
| `engine.createSwapChain(Surface)`, `beginFrame/render/endFrame`, `flushAndWait` | high | |
| teardown: `destroyAsset`, `destroyMaterials`, `destroyCameraComponent`, etc. | medium-high | wrapped in try/catch |

Gradle coordinates: `com.google.android.filament:filament-android:1.56.4`, `...:gltfio-android:1.56.4`. If 1.56.4 is not
published, change `filamentVersion` in `app/build.gradle.kts` (any 1.5x should compile with these calls).
