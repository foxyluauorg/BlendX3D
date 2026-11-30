package com.blendx3d.studio.filament

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.view.Choreographer
import android.view.Surface
import android.view.SurfaceView
import com.blendx3d.studio.MemoryBudget
import com.blendx3d.studio.MeshMirror
import com.blendx3d.studio.NativeGeometry
import com.blendx3d.studio.ViewportFrame
import com.blendx3d.studio.ObjectDelta
import com.blendx3d.studio.SceneMirror
import com.blendx3d.studio.TextureMirror
import com.google.android.filament.*
import com.google.android.filament.android.UiHelper
import com.google.android.filament.gltfio.AssetLoader
import com.google.android.filament.gltfio.FilamentAsset
import com.google.android.filament.gltfio.Gltfio
import com.google.android.filament.gltfio.ResourceLoader
import com.google.android.filament.gltfio.UbershaderProvider
import org.json.JSONObject
import java.nio.ByteBuffer
import java.util.concurrent.Executors
import kotlin.math.*

/**
 * Embedded native GPU viewport: Filament (Vulkan, falling back to OpenGL ES) rendering the synchronized HTML scene with
 * full glTF PBR (textures, emissive, AO, alpha), real-time shadows, and HDRI/IBL lighting.
 *
 * It owns no input: all touch/mouse interaction, gizmos, grid and overlays stay in the HTML viewport above it. The HTML scene is the
 * only authoritative scene; this view reads the mirrors, follows the per-frame camera/transform fast path ([setFrame]) and
 * reports back which geometry it is actually drawing ([onAck]) so the HTML side only hands a mesh over once it is on screen.
 */
internal class FilamentPreview(
    context: Context,
    private val meshes: MeshMirror,
    private val textures: TextureMirror,
    private val scene: SceneMirror,
    private val onAck: (String) -> Unit,
    private val onStatus: (String) -> Unit
) : SurfaceView(context), Choreographer.FrameCallback {

    private class Obj(val id: String, val matrix: FloatArray, val visible: Boolean, val sig: String, val material: JSONObject, val pbr: JSONObject?, val mirrored: Boolean, val tag: String, val texReady: Boolean)
    private class Live(val key: String, val asset: FilamentAsset, var visible: Boolean, var matrix: FloatArray, val tag: String, val texReady: Boolean)

    private val main = Handler(Looper.getMainLooper())
    private val worker = Executors.newSingleThreadExecutor { r -> Thread(r, "bx-filament-build").apply { isDaemon = true } }
    private val choreographer = Choreographer.getInstance()
    private var destroyed = false
    private var running = false
    private var framesLeft = 3
    private var framesPresented = 0

    init { Filament.init(); Gltfio.init(); MemoryBudget.init(context) }
    private val engine: Engine = GpuBackend.createEngine(context)
    private val renderer: Renderer = engine.createRenderer()
    private val filScene: com.google.android.filament.Scene = engine.createScene()
    private val view: View = engine.createView()
    private val cameraEntity = EntityManager.get().create()
    private val camera: Camera = engine.createCamera(cameraEntity)
    private var swapChain: SwapChain? = null
    private val uiHelper = UiHelper(UiHelper.ContextErrorPolicy.DONT_CHECK)
    private val provider = UbershaderProvider(engine)
    private val loader = AssetLoader(engine, provider, EntityManager.get())
    private val resourceLoader = ResourceLoader(engine)

    private val live = HashMap<String, Live>()
    private val pending = HashMap<String, String>()
    private val failed = HashSet<String>()
    private var lightEntities = IntArray(0)
    private var lastSnapshot: String? = null
    private var lastData: JSONObject? = null
    private var lastMirrorVersion = -1L
    private var lastLightsJson = ""
    private var lastSkyKey = ""
    private var env: EnvironmentLight? = null
    private var envPending = false
    private var hdriBackground = false
    private var userHdri: Boolean = false
    private var bgColor = floatArrayOf(.09f, .1f, .12f)
    private var skyboxColor: Skybox? = null
    private var shadowsOn = true
    private var softShadows = false
    private var lens = doubleArrayOf(50.0, 0.1, 1000.0)
    private var htmlCamera = FloatArray(16).also { Matrix4.identity(it) }
    private var width = 1; private var height = 1

    // ---- fast path from the HTML viewport (camera, cropped projection, object transforms/visibility) ----
    private val frameLock = Any()
    private var pendingFrame: ViewportFrame? = null
    private var customProjection: DoubleArray? = null
    private var customNearFar = doubleArrayOf(0.1, 1000.0)
    private val fast = HashMap<String, ObjectDelta>()   // newest per-object state; authoritative over the 120 ms metadata snapshot
    private var ackDirty = false
    @Volatile private var presentedSinceSurface = 0

    val backendLabel: String get() = GpuBackend.label

    init {
        uiHelper.renderCallback = object : UiHelper.RendererCallback {
            override fun onNativeWindowChanged(surface: Surface) {
                swapChain?.let { engine.destroySwapChain(it) }
                swapChain = engine.createSwapChain(surface, uiHelper.swapChainFlags)
                presentedSinceSurface = 0; framesLeft = 3
            }
            override fun onDetachedFromSurface() {
                swapChain?.let { engine.destroySwapChain(it); engine.flushAndWait(); swapChain = null }
                presentedSinceSurface = 0; onAck("{}")   // nothing is on screen any more: HTML draws every mesh itself until we re-acknowledge
            }
            override fun onResized(width: Int, height: Int) {
                this@FilamentPreview.width = max(1, width); this@FilamentPreview.height = max(1, height)
                view.viewport = Viewport(0, 0, this@FilamentPreview.width, this@FilamentPreview.height)
                if (customProjection == null) updateProjection(); framesLeft = 3
            }
        }
        uiHelper.attachTo(this)
        configureView()
        camera.setExposure(16f, 1f / 125f, 100f)
        view.scene = filScene; view.camera = camera
        setSkyColor(bgColor)
        installDefaultEnvironment(floatArrayOf(.55f, .62f, .75f), floatArrayOf(.18f, .17f, .16f))
        onStatus("Filament · ${GpuBackend.label} · ${MemoryBudget.tier.name.lowercase()} tier" + (GpuBackend.lastError?.let { " · $it" } ?: ""))
    }

    // ---------------------------------------------------------------- view quality (mobile tiers)
    private fun configureView() {
        view.setShadowingEnabled(true)
        view.setShadowType(View.ShadowType.PCF)
        view.isPostProcessingEnabled = true
        view.dynamicResolutionOptions = View.DynamicResolutionOptions().apply { enabled = true; quality = View.QualityLevel.MEDIUM }
        view.renderQuality = View.RenderQuality().apply { hdrColorBuffer = if (MemoryBudget.tier == MemoryBudget.Tier.LOW) View.QualityLevel.LOW else View.QualityLevel.MEDIUM }
        when (MemoryBudget.tier) {
            MemoryBudget.Tier.LOW -> { view.antiAliasing = View.AntiAliasing.FXAA }
            MemoryBudget.Tier.MID -> { view.antiAliasing = View.AntiAliasing.FXAA }
            MemoryBudget.Tier.HIGH -> {
                view.antiAliasing = View.AntiAliasing.NONE
                view.multiSampleAntiAliasingOptions = View.MultiSampleAntiAliasingOptions().apply { enabled = true; sampleCount = 4 }
                view.ambientOcclusionOptions = View.AmbientOcclusionOptions().apply { enabled = true; quality = View.QualityLevel.MEDIUM }
            }
        }
        view.bloomOptions = View.BloomOptions().apply { enabled = false }
    }
    private fun updateProjection() {
        camera.setProjection(lens[0], width.toDouble() / height, lens[1], lens[2], Camera.Fov.VERTICAL)
    }

    // ---------------------------------------------------------------- lifecycle
    fun onResumeView() { if (!running && !destroyed) { running = true; choreographer.postFrameCallback(this) } }
    fun onPauseView() { running = false; choreographer.removeFrameCallback(this) }
    fun trimMemory(critical: Boolean) {
        if (destroyed || !critical) return
        if (userHdri) { dropUserHdri() }
        engine.flushAndWait()
    }
    fun destroy() {
        if (destroyed) return
        destroyed = true; onPauseView(); worker.shutdownNow()
        uiHelper.detach()
        for (l in live.values) { filScene.removeEntities(l.asset.entities); loader.destroyAsset(l.asset) }
        live.clear()
        clearLights()
        env?.let { filScene.indirectLight = null; filScene.skybox = null; it.destroy() }
        skyboxColor?.let { engine.destroySkybox(it) }
        resourceLoader.destroy(); loader.destroy(); provider.destroyMaterials(); provider.destroy()
        engine.destroyView(view); engine.destroyScene(filScene); engine.destroyCameraComponent(cameraEntity)
        EntityManager.get().destroy(cameraEntity); engine.destroyRenderer(renderer)
        swapChain?.let { engine.destroySwapChain(it) }
        engine.flushAndWait(); engine.destroy()
    }

    // ---------------------------------------------------------------- frame loop (render on demand)
    override fun doFrame(frameTimeNanos: Long) {
        if (!running || destroyed) return
        choreographer.postFrameCallback(this)
        syncFromMirrors()
        val sc = swapChain
        if (framesLeft <= 0 || sc == null || !uiHelper.isReadyToRender) return
        framesLeft--
        applyCamera()
        if (renderer.beginFrame(sc, frameTimeNanos)) {
            renderer.render(view); renderer.endFrame()
            presentedSinceSurface++
            if (++framesPresented == 2) GpuBackend.confirmFirstFrame(context)
            if (presentedSinceSurface == 2) ackDirty = true
        }
        if (ackDirty && presentedSinceSurface >= 2) { ackDirty = false; onAck(ackJson()) }
    }
    /** Table of meshes that are really on screen: {id:{t:geometryTag,x:texturesReady}}. HTML masks only these. */
    private fun ackJson(): String {
        val o = JSONObject()
        for ((id, l) in live) if (l.tag.isNotEmpty()) o.put(id, JSONObject().put("t", l.tag).put("x", l.texReady))
        return o.toString()
    }
    /** Called from the WebView thread; applied on the next render frame. */
    fun setFrame(f: ViewportFrame) { synchronized(frameLock) { pendingFrame = f }; framesLeft = max(framesLeft, 2) }
    private fun drainFrame() {
        val f = synchronized(frameLock) { pendingFrame.also { pendingFrame = null } } ?: return
        htmlCamera = f.camera; customProjection = f.projection; customNearFar = doubleArrayOf(f.near, f.far)
        for (d in f.deltas) {
            fast[d.id] = d
            live[d.id]?.let { l ->
                if (l.visible != d.visible) { l.visible = d.visible; if (d.visible) filScene.addEntities(l.asset.entities) else filScene.removeEntities(l.asset.entities) }
                if (!l.matrix.contentEquals(d.matrix)) { l.matrix = d.matrix; setTransform(l.asset, d.matrix) }
            }
        }
    }
    private fun applyCamera() {
        drainFrame()
        camera.setModelMatrix(htmlCamera)
        customProjection?.let { camera.setCustomProjection(it, customNearFar[0], customNearFar[1]) }
    }

    // ---------------------------------------------------------------- mirror -> Filament
    private fun srgb(c: Double): Float { val v = c.coerceIn(0.0, 1.0); return (if (v <= 0.04045) v / 12.92 else ((v + 0.055) / 1.055).pow(2.4)).toFloat() }
    private fun syncFromMirrors() {
        val raw = scene.snapshot()
        if (raw.isEmpty()) return
        val version = meshes.version * 1_000_003L + textures.version
        if (raw !== lastSnapshot) {
            lastSnapshot = raw; lastMirrorVersion = version
            lastData = try { JSONObject(raw) } catch (_: Exception) { null }
            lastData?.let { try { applySnapshot(it) } catch (_: Exception) { } }
            framesLeft = max(framesLeft, 3)
        } else if (version != lastMirrorVersion) {
            // geometry or texture payloads arrived/changed without a scene-metadata change (e.g. sculpting, late textures)
            lastMirrorVersion = version
            lastData?.let { try { applySnapshot(it) } catch (_: Exception) { } }
        }
    }
    private fun applySnapshot(data: JSONObject) {
        if (customProjection == null) { // before the first fast-path frame arrives: use the metadata camera
            val cam = data.getJSONArray("camera"); htmlCamera = FloatArray(16) { cam.getDouble(it).toFloat() }
            data.optJSONObject("lens")?.let { l -> val n = doubleArrayOf(l.getDouble("fov"), l.getDouble("near"), l.getDouble("far")); if (!n.contentEquals(lens)) { lens = n; updateProjection() } }
        }
        val envJson = data.optJSONObject("env")
        shadowsOn = envJson?.optBoolean("shadows", true) ?: true
        softShadows = envJson?.optBoolean("softShadows", false) ?: false
        view.setShadowingEnabled(shadowsOn)
        view.setShadowType(if (softShadows) View.ShadowType.VSM else View.ShadowType.PCF)
        envJson?.optJSONArray("background")?.let { b -> bgColor = floatArrayOf(srgb(b.getDouble(0)), srgb(b.getDouble(1)), srgb(b.getDouble(2))) }
        if (!hdriBackground) setSkyColor(bgColor)
        // ----- lights
        val lights = data.optJSONArray("lights")
        val lightsJson = lights?.toString() ?: ""
        if (lightsJson != lastLightsJson) { lastLightsJson = lightsJson; rebuildLights(lights) }
        // ----- objects
        val arr = data.getJSONArray("meshes"); val seen = HashSet<String>(); val all = meshes.snapshot()
        for (i in 0 until arr.length()) {
            val o = arr.getJSONObject(i); val id = o.getString("id")
            if (o.getBoolean("unsupported")) continue
            val mesh = all[id] ?: continue
            seen.add(id)
            val fastState = fast[id]   // per-frame state wins over the slower metadata snapshot
            val m = o.getJSONArray("matrix"); val mat = fastState?.matrix ?: FloatArray(16) { m.getDouble(it).toFloat() }
            val visible = fastState?.visible ?: o.getBoolean("visible")
            val pbr = o.optJSONObject("pbr")
            val mirrored = det3(mat) < 0f
            val present = StringBuilder(); var texReady = true
            pbr?.optJSONObject("maps")?.let { maps -> val names = maps.keys(); while (names.hasNext()) { val k = names.next(); val have = textures.get(maps.getString(k)) != null; if (!have) texReady = false; present.append(k).append(if (have) '1' else '0') } }
            val obj = Obj(id, mat, visible, "${o.getJSONObject("material")}|${pbr}|$present|$mirrored", o.getJSONObject("material"), pbr, mirrored, mesh.tag, texReady)
            requestAsset(obj, mesh)
            live[id]?.let { l ->
                if (l.visible != obj.visible) { l.visible = obj.visible; if (obj.visible) filScene.addEntities(l.asset.entities) else filScene.removeEntities(l.asset.entities) }
                if (!l.matrix.contentEquals(mat)) { l.matrix = mat; setTransform(l.asset, mat) }
            }
        }
        for (id in live.keys.toList()) if (id !in seen) { removeAsset(id); fast.remove(id) }
        for (id in failed.toList()) if (id !in seen) failed.remove(id)
    }
    private fun det3(m: FloatArray): Float =
        m[0] * (m[5] * m[10] - m[9] * m[6]) - m[4] * (m[1] * m[10] - m[9] * m[2]) + m[8] * (m[1] * m[6] - m[5] * m[2])
    private fun setTransform(asset: FilamentAsset, mat: FloatArray) {
        val tm = engine.transformManager; tm.setTransform(tm.getInstance(asset.root), mat)
    }

    // ---- assets: GLB is built natively on a worker thread, instantiated on the render thread
    private fun requestAsset(o: Obj, mesh: MeshMirror.Mesh) {
        val key = "${System.identityHashCode(mesh)}|${o.sig}"
        if (live[o.id]?.key == key || pending[o.id] == key || "${o.id}|$key" in failed) return
        pending[o.id] = key
        val pbr = o.pbr; val mat = o.material
        val pngs = arrayOfNulls<ByteArray>(5)
        pbr?.optJSONObject("maps")?.let { m ->
            val names = arrayOf("base", "normal", "metalRough", "emissive", "occlusion")
            for (i in names.indices) if (m.has(names[i])) pngs[i] = textures.get(m.getString(names[i]))
        }
        val hasUv = mesh.uvs != null
        worker.execute {
            val glb = try {
                val normals = mesh.normals ?: NativeGeometry.normals(mesh.vertices, mesh.indices)
                if (normals == null) null else {
                    val c = mat.getJSONArray("color")
                    val opacity = pbr?.optDouble("opacity", 1.0) ?: 1.0
                    val transparent = pbr?.optBoolean("transparent", false) ?: false
                    val alphaTest = pbr?.optDouble("alphaTest", 0.0) ?: 0.0
                    val em = pbr?.optJSONArray("emissive"); val ei = pbr?.optDouble("emissiveIntensity", 1.0) ?: 1.0
                    fun e(i: Int) = ((em?.getDouble(i) ?: 0.0) * ei).coerceIn(0.0, 1.0)
                    val material = floatArrayOf(
                        srgb(c.getDouble(0)), srgb(c.getDouble(1)), srgb(c.getDouble(2)), if (transparent) opacity.toFloat() else 1f,
                        srgb(e(0)), srgb(e(1)), srgb(e(2)),
                        mat.getDouble("metalness").toFloat(), mat.getDouble("roughness").toFloat().coerceAtLeast(0.045f),
                        if ((pbr?.optBoolean("doubleSided", false) ?: false) || o.mirrored || transparent) 1f else 0f,
                        if (transparent) 1f else if (alphaTest > 0) 2f else 0f, alphaTest.toFloat())
                    NativeGeometry.buildGlb(mesh.vertices, normals, if (hasUv) mesh.uvs else null, mesh.indices, material, pngs[0], pngs[1], pngs[2], pngs[3], pngs[4])
                }
            } catch (_: Throwable) { null }
            main.post {
                if (destroyed) return@post
                if (pending[o.id] == key) pending.remove(o.id)
                if (glb == null) { failed.add("${o.id}|$key"); return@post }
                install(o, key, glb)
            }
        }
    }
    private fun install(o: Obj, key: String, glb: ByteArray) {
        val asset = loader.createAsset(ByteBuffer.wrap(glb)) ?: run { failed.add("${o.id}|$key"); return }
        resourceLoader.loadResources(asset)
        asset.releaseSourceData() // free the CPU copy of the GLB buffers (mobile memory)
        val rcm = engine.renderableManager
        val cast = o.pbr?.optBoolean("cast", true) ?: true; val recv = o.pbr?.optBoolean("receive", true) ?: true
        for (e in asset.entities) if (rcm.hasComponent(e)) { val inst = rcm.getInstance(e); rcm.setCastShadows(inst, cast); rcm.setReceiveShadows(inst, recv) }
        setTransform(asset, o.matrix)
        removeAsset(o.id)
        if (o.visible) filScene.addEntities(asset.entities)
        live[o.id] = Live(key, asset, o.visible, o.matrix, o.tag, o.texReady); ackDirty = true
        framesLeft = max(framesLeft, 3)
    }
    private fun removeAsset(id: String) {
        live.remove(id)?.let { filScene.removeEntities(it.asset.entities); loader.destroyAsset(it.asset); framesLeft = max(framesLeft, 3); ackDirty = true }
    }

    // ---- lights + real-time shadows
    private fun clearLights() {
        val lm = engine.lightManager
        for (e in lightEntities) { filScene.removeEntity(e); lm.destroy(e); EntityManager.get().destroy(e) }
        lightEntities = IntArray(0)
    }
    private fun rebuildLights(arr: org.json.JSONArray?) {
        clearLights()
        val out = ArrayList<Int>(); var ambient = floatArrayOf(0f, 0f, 0f); var ground = floatArrayOf(0f, 0f, 0f); var haveAmbient = false
        if (arr != null) for (i in 0 until arr.length()) {
            val l = arr.getJSONObject(i); if (!l.optBoolean("visible", true)) continue
            val col = l.getJSONArray("color"); val r = srgb(col.getDouble(0)); val g = srgb(col.getDouble(1)); val b = srgb(col.getDouble(2))
            val inten = l.getDouble("intensity").toFloat(); val p = l.getJSONArray("position"); val d = l.getJSONArray("direction")
            val type = l.getString("type")
            if (type == "ambient") { ambient = floatArrayOf(ambient[0] + r * inten, ambient[1] + g * inten, ambient[2] + b * inten); ground = floatArrayOf(ground[0] + r * inten, ground[1] + g * inten, ground[2] + b * inten); haveAmbient = true; continue }
            if (type == "hemisphere") {
                ambient = floatArrayOf(ambient[0] + r * inten, ambient[1] + g * inten, ambient[2] + b * inten)
                val gc = l.optJSONArray("ground")
                if (gc != null) ground = floatArrayOf(ground[0] + srgb(gc.getDouble(0)) * inten, ground[1] + srgb(gc.getDouble(1)) * inten, ground[2] + srgb(gc.getDouble(2)) * inten)
                haveAmbient = true; continue
            }
            val e = EntityManager.get().create()
            val casts = shadowsOn && l.optBoolean("castShadow", false)
            val shadow = LightManager.ShadowOptions().apply { mapSize = MemoryBudget.shadowMap; stable = false }
            val builder = when (type) {
                "directional" -> LightManager.Builder(LightManager.Type.DIRECTIONAL).direction(d.getDouble(0).toFloat(), d.getDouble(1).toFloat(), d.getDouble(2).toFloat()).intensity(inten * LUX_PER_UNIT)
                "spot" -> LightManager.Builder(LightManager.Type.SPOT).position(p.getDouble(0).toFloat(), p.getDouble(1).toFloat(), p.getDouble(2).toFloat())
                    .direction(d.getDouble(0).toFloat(), d.getDouble(1).toFloat(), d.getDouble(2).toFloat())
                    .spotLightCone((l.getDouble("angle") * (1.0 - l.getDouble("penumbra")) ).toFloat().coerceAtLeast(0.01f), l.getDouble("angle").toFloat())
                    .falloff(l.getDouble("distance").toFloat().let { if (it > 0f) it else 200f }).intensity(inten * LUMENS_PER_UNIT)
                else -> LightManager.Builder(LightManager.Type.POINT).position(p.getDouble(0).toFloat(), p.getDouble(1).toFloat(), p.getDouble(2).toFloat())
                    .falloff(l.getDouble("distance").toFloat().let { if (it > 0f) it else 200f }).intensity(inten * LUMENS_PER_UNIT)
            }
            builder.color(r, g, b).castShadows(casts && type != "point").shadowOptions(shadow).build(engine, e)
            filScene.addEntity(e); out.add(e)
        }
        lightEntities = out.toIntArray()
        if (arr == null || arr.length() == 0) addFallbackSun()
        // Ambient/hemisphere lights drive the procedural environment unless the user loaded an HDRI.
        if (haveAmbient && !userHdri) {
            val key = ambient.joinToString(",") + "/" + ground.joinToString(",")
            if (key != lastSkyKey) { lastSkyKey = key; installDefaultEnvironment(ambient.map { it.coerceIn(0f, 4f) }.toFloatArray(), ground.map { it.coerceIn(0f, 4f) }.toFloatArray()) }
        }
        framesLeft = max(framesLeft, 3)
    }
    private fun addFallbackSun() {
        val e = EntityManager.get().create()
        LightManager.Builder(LightManager.Type.DIRECTIONAL).color(1f, .98f, .95f).intensity(90000f).direction(-.4f, -.8f, -.5f)
            .castShadows(shadowsOn).shadowOptions(LightManager.ShadowOptions().apply { mapSize = MemoryBudget.shadowMap }).build(engine, e)
        filScene.addEntity(e); lightEntities = lightEntities + e
    }

    // ---- environment (HDRI + procedural)
    private fun setSkyColor(c: FloatArray) {
        if (hdriBackground && env != null) return
        skyboxColor?.let { if (filScene.skybox === it) { engine.destroySkybox(it); skyboxColor = null } }
        if (skyboxColor == null) { skyboxColor = Skybox.Builder().color(c[0], c[1], c[2], 1f).build(engine) }
        filScene.skybox = skyboxColor
    }
    private fun swapEnvironment(next: EnvironmentLight) {
        val old = env
        filScene.indirectLight = next.light
        filScene.skybox = if (hdriBackground && next.isHdri) next.skybox else (skyboxColor ?: next.skybox)
        env = next
        if (old != null) { engine.flushAndWait(); old.destroy() }
        framesLeft = max(framesLeft, 3)
    }
    private fun installDefaultEnvironment(sky: FloatArray, ground: FloatArray) {
        if (envPending || userHdri) return
        envPending = true; val size = MemoryBudget.iblSize
        worker.execute {
            val data = try { EnvironmentLight.prefilterSky(sky, ground) } catch (_: Throwable) { null }
            main.post {
                envPending = false
                if (destroyed || userHdri || data == null) return@post
                EnvironmentLight.create(engine, data, size, false, EnvironmentLight.IBL_INTENSITY)?.let { swapEnvironment(it) }
            }
        }
    }
    /** Loads a Radiance .hdr file (equirectangular). Returns false immediately if one is already being processed. */
    fun loadHdri(bytes: ByteArray) {
        if (envPending || destroyed) { onStatus("HDRI busy"); return }
        envPending = true; val size = MemoryBudget.iblSize
        onStatus("Processing HDRI…")
        worker.execute {
            val data = try { EnvironmentLight.prefilterHdr(bytes) } catch (_: Throwable) { null }
            main.post {
                envPending = false
                if (destroyed) return@post
                val made = if (data != null) EnvironmentLight.create(engine, data, size, true, EnvironmentLight.IBL_INTENSITY) else null
                if (made == null) { onStatus("HDRI rejected (need Radiance .hdr RGBE, max 4096×2048)"); return@post }
                userHdri = true; swapEnvironment(made); onStatus("HDRI loaded")
            }
        }
    }
    private fun dropUserHdri() { userHdri = false; hdriBackground = false; lastSkyKey = ""; setSkyColor(bgColor); installDefaultEnvironment(floatArrayOf(.55f, .62f, .75f), floatArrayOf(.18f, .17f, .16f)) }
    fun clearHdri() { dropUserHdri(); onStatus("HDRI cleared") }
    fun setHdriBackground(on: Boolean) { hdriBackground = on; env?.let { if (it.isHdri) filScene.skybox = if (on) it.skybox else skyboxColor }; if (!on) setSkyColor(bgColor); framesLeft = max(framesLeft, 3) }
    fun setIblIntensity(v: Float) { env?.light?.intensity = v.coerceIn(0f, 150000f); framesLeft = max(framesLeft, 3) }
    fun setShadowQuality(softer: Boolean) { view.setShadowType(if (softer) View.ShadowType.VSM else View.ShadowType.PCF); framesLeft = max(framesLeft, 3) }

    companion object {
        /** Three.js light intensities are unitless; these map them to photometric units for Filament's default exposure. */
        const val LUX_PER_UNIT = 80000f
        const val LUMENS_PER_UNIT = 2.5e7f // intensity 1 ~ sun-equivalent illuminance at 5 m
    }
}

private object Matrix4 { fun identity(m: FloatArray) { m.fill(0f); m[0] = 1f; m[5] = 1f; m[10] = 1f; m[15] = 1f } }
