package com.blendx3d.studio.render

import android.content.Context
import android.graphics.PixelFormat
import android.util.Log
import android.view.Choreographer
import android.view.SurfaceHolder
import android.view.SurfaceView
import android.view.WindowManager
import com.google.android.filament.Camera
import com.google.android.filament.Engine
import com.google.android.filament.EntityManager
import com.google.android.filament.Filament
import com.google.android.filament.IndirectLight
import com.google.android.filament.LightManager
import com.google.android.filament.Renderer
import com.google.android.filament.Scene
import com.google.android.filament.SwapChain
import com.google.android.filament.View
import com.google.android.filament.Viewport
import com.google.android.filament.gltfio.AssetLoader
import com.google.android.filament.gltfio.FilamentAsset
import com.google.android.filament.gltfio.Gltfio
import com.google.android.filament.gltfio.ResourceLoader
import com.google.android.filament.gltfio.UbershaderProvider
import java.nio.ByteBuffer

/**
 * Native GPU viewport (Google Filament 1.56.x). Vulkan is preferred when the device exposes Vulkan 1.1 and the previous
 * start-up did not crash; otherwise OpenGL ES 3. ALL methods must be called on the main thread.
 *
 * Filament API usage is deliberately conservative: option objects are always constructed fresh (never read back through
 * getters), only long-stable calls are used, and every Filament call path is wrapped so a failure degrades to the
 * Three.js viewport via [onFatal] instead of crashing.
 */
class FilamentViewport(context: Context) : SurfaceView(context), SurfaceHolder.Callback, Choreographer.FrameCallback {
    private val prefs = context.getSharedPreferences("bx_render", Context.MODE_PRIVATE)
    private val engine: Engine
    val backendName: String
    val tier: Tier = DeviceTier.detect(context)
    var qualityLevel: Int = DeviceTier.levelFor(tier)
        private set
    private var autoQuality = true

    /** Called (main thread) when the native renderer hits an unrecoverable error. */
    var onFatal: ((String) -> Unit)? = null
    var failed = false
        private set

    private val renderer: Renderer
    private val scene: Scene
    private val view: View
    private val cameraEntity: Int
    private val camera: Camera
    private val sun: Int
    private val indirect: IndirectLight
    private val materials: UbershaderProvider
    private val assetLoader: AssetLoader
    private val resourceLoader: ResourceLoader
    private var swapChain: SwapChain? = null
    private var clearColor = floatArrayOf(0.24f, 0.24f, 0.24f, 1f)

    private class Item(val asset: FilamentAsset, var matrix: FloatArray?, val tris: Int)
    private val items = HashMap<String, Item>()

    // ---- stats ----
    private var dirtyFrames = 3
    private var running = false
    private var lastFrameNs = 0L
    private var emaFrameMs = 16.0
    private var worstFrameMs = 0.0
    private var slowFrames = 0
    private var firstFrameDone = false
    var droppedFrames = 0L
        private set
    var framesRendered = 0L
        private set
    var meshUploads = 0L
        private set
    private val displayHz: Float = (context.getSystemService(Context.WINDOW_SERVICE) as WindowManager).defaultDisplay.refreshRate
    private var rect = intArrayOf(0, 0, 1, 1)  // x, y, w, h in px, top-left origin

    init {
        Filament.init()
        Gltfio.init()
        cameraEntity = EntityManager.get().create()
        sun = EntityManager.get().create()
        // Crash guard: a native abort during Vulkan init leaves "vk_pending" set; next launch falls back to OpenGL.
        if (prefs.getBoolean("vk_pending", false)) prefs.edit().putBoolean("force_gl", true).putBoolean("vk_pending", false).commit()
        val wantVulkan = DeviceTier.vulkanSupported(context) && !prefs.getBoolean("force_gl", false)
        var eng: Engine? = null
        var name = "opengl"
        if (wantVulkan) {
            prefs.edit().putBoolean("vk_pending", true).commit()
            try { eng = Engine.create(Engine.Backend.VULKAN); name = "vulkan" }
            catch (t: Throwable) { Log.w(TAG, "Vulkan engine failed, falling back to OpenGL ES", t); eng = null }
            if (eng == null) prefs.edit().putBoolean("vk_pending", false).commit()
        }
        engine = eng ?: Engine.create(Engine.Backend.OPENGL)
        backendName = name

        renderer = engine.createRenderer()
        scene = engine.createScene()
        view = engine.createView()
        camera = engine.createCamera(cameraEntity)
        view.scene = scene
        view.camera = camera
        applyClear()

        LightManager.Builder(LightManager.Type.DIRECTIONAL).color(1f, 0.98f, 0.95f).intensity(90_000f)
            .direction(-0.35f, -0.8f, -0.45f).castShadows(true).build(engine, sun)
        scene.addEntity(sun)
        indirect = IndirectLight.Builder().irradiance(1, floatArrayOf(1f, 1f, 1f)).intensity(28_000f).build(engine)
        scene.indirectLight = indirect

        materials = UbershaderProvider(engine)
        assetLoader = AssetLoader(engine, materials, EntityManager.get())
        resourceLoader = ResourceLoader(engine)

        applyQuality(qualityLevel)
        holder.setFormat(PixelFormat.OPAQUE)
        holder.addCallback(this)
    }

    private fun applyClear() {
        val o = Renderer.ClearOptions()
        o.clear = true
        o.clearColor = clearColor
        renderer.clearOptions = o
    }

    // ---- quality ------------------------------------------------------------------------------------------------
    fun setQuality(level: Int?, auto: Boolean) {
        autoQuality = auto
        if (level != null) guard("setQuality") { applyQuality(level) }
        invalidate3d()
    }

    private fun applyQuality(level: Int) {
        qualityLevel = level.coerceIn(0, 2)
        val p = DeviceTier.profile(qualityLevel, displayHz)
        val msaa = View.MultiSampleAntiAliasingOptions()
        msaa.enabled = p.msaaSamples > 1
        msaa.sampleCount = p.msaaSamples
        view.multiSampleAntiAliasingOptions = msaa
        view.antiAliasing = if (p.fxaa) View.AntiAliasing.FXAA else View.AntiAliasing.NONE
        view.setShadowingEnabled(p.shadows)
        val dyn = View.DynamicResolutionOptions()
        dyn.enabled = true
        dyn.minScale = p.dynMinScale
        dyn.maxScale = p.dynMaxScale
        dyn.quality = View.QualityLevel.MEDIUM
        view.dynamicResolutionOptions = dyn
        val fr = Renderer.FrameRateOptions()
        fr.interval = p.frameInterval.toFloat()
        renderer.setFrameRateOptions(fr)
        slowFrames = 0
    }

    // ---- scene API ----------------------------------------------------------------------------------------------
    fun setCamera(model: FloatArray, proj: DoubleArray, near: Double, far: Double, r: IntArray, bg: FloatArray) = guard("setCamera") {
        camera.setModelMatrix(model)
        camera.setCustomProjection(proj, near, far)
        if (r.size == 4 && r[2] > 0 && r[3] > 0) rect = r
        if (bg.size >= 3 && (clearColor[0] != bg[0] || clearColor[1] != bg[1] || clearColor[2] != bg[2])) {
            clearColor = floatArrayOf(bg[0], bg[1], bg[2], 1f); applyClear()
        }
        updateViewport()
        invalidate3d()
    }

    /** Returns false if the asset could not be created (caller then lets Three.js draw that object). */
    fun upsertMesh(id: String, glb: ByteArray, matrix: FloatArray?, tris: Int): Boolean {
        if (failed) return false
        var pending: FilamentAsset? = null
        return try {
            removeMesh(id)
            val buf = ByteBuffer.allocateDirect(glb.size).put(glb)
            buf.flip()
            val asset = assetLoader.createAsset(buf) ?: return false
            pending = asset
            resourceLoader.loadResources(asset)
            asset.releaseSourceData()
            if (matrix != null) applyTransform(asset, matrix)
            scene.addEntities(asset.entities)
            items[id] = Item(asset, matrix, tris)
            pending = null
            meshUploads++
            invalidate3d()
            true
        } catch (t: Throwable) {
            pending?.let { asset ->
                try { scene.removeEntities(asset.entities) } catch (_: Throwable) {}
                try { assetLoader.destroyAsset(asset) } catch (cleanup: Throwable) { Log.w(TAG, "Failed asset cleanup", cleanup) }
            }
            Log.w(TAG, "upsertMesh($id) failed", t)
            false
        }
    }

    fun setTransform(id: String, m: FloatArray) = guard("setTransform") {
        val item = items[id] ?: return@guard
        item.matrix = m
        applyTransform(item.asset, m)
        invalidate3d()
    }

    fun removeMesh(id: String) {
        val item = items.remove(id) ?: return
        try {
            scene.removeEntities(item.asset.entities)
            assetLoader.destroyAsset(item.asset)
        } catch (t: Throwable) { Log.w(TAG, "removeMesh($id) failed", t) }
        invalidate3d()
    }

    fun clearMeshes() { items.keys.toList().forEach { removeMesh(it) } }
    fun meshCount() = items.size
    fun triangleCount(): Long = items.values.sumOf { it.tris.toLong() }
    fun fps(): Double = if (framesRendered > 0 && !failed && emaFrameMs > 0) 1000.0 / emaFrameMs else 0.0
    fun frameMs(): Double = emaFrameMs
    fun worstFrameMs(): Double = worstFrameMs.also { worstFrameMs = 0.0 }

    private fun applyTransform(asset: FilamentAsset, m: FloatArray) {
        val tm = engine.transformManager
        val inst = tm.getInstance(asset.root)
        if (inst != 0) tm.setTransform(inst, m)
    }

    private fun updateViewport() {
        val h = height
        if (h <= 0 || width <= 0) return
        val x = rect[0].coerceIn(0, width - 1)
        val w = rect[2].coerceAtMost(width - x).coerceAtLeast(1)
        val top = rect[1].coerceIn(0, h - 1)
        val hh = rect[3].coerceAtMost(h - top).coerceAtLeast(1)
        view.viewport = Viewport(x, h - top - hh, w, hh)  // Filament origin is bottom-left
    }

    private inline fun guard(what: String, block: () -> Unit) {
        if (failed) return
        try { block() } catch (t: Throwable) { fail("$what: ${t.javaClass.simpleName}: ${t.message}") }
    }

    private fun fail(msg: String) {
        if (failed) return
        failed = true
        Log.e(TAG, "native viewport failed: $msg")
        running = false
        Choreographer.getInstance().removeFrameCallback(this)
        onFatal?.invoke(msg)
    }

    private fun invalidate3d() { if (failed) return; dirtyFrames = 3; startLoop() }

    // ---- loop ---------------------------------------------------------------------------------------------------
    private fun startLoop() {
        if (failed || running || swapChain == null) return
        running = true
        lastFrameNs = 0
        Choreographer.getInstance().postFrameCallback(this)
    }

    fun pause() { running = false; Choreographer.getInstance().removeFrameCallback(this) }
    fun resume() { invalidate3d() }

    override fun doFrame(frameTimeNanos: Long) {
        if (!running || failed) return
        val sc = swapChain
        if (sc == null || dirtyFrames <= 0) { running = false; return }
        dirtyFrames--
        try {
            if (lastFrameNs != 0L) {
                val dt = (frameTimeNanos - lastFrameNs) / 1e6
                if (dt < 100) {  // ignore idle gaps
                    emaFrameMs = emaFrameMs * 0.9 + dt * 0.1
                    if (dt > worstFrameMs) worstFrameMs = dt
                    val budget = 1000.0 / (displayHz / DeviceTier.profile(qualityLevel, displayHz).frameInterval)
                    if (dt > budget * 1.5) droppedFrames++
                    if (autoQuality && emaFrameMs > budget * 1.35) slowFrames++ else slowFrames = 0
                    if (slowFrames > 90 && qualityLevel > 0) { applyQuality(qualityLevel - 1); Log.i(TAG, "adaptive: quality -> $qualityLevel") }
                }
            }
            lastFrameNs = frameTimeNanos
            if (renderer.beginFrame(sc, frameTimeNanos)) {
                renderer.render(view)
                renderer.endFrame()
                framesRendered++
                if (!firstFrameDone) { firstFrameDone = true; prefs.edit().putBoolean("vk_pending", false).putBoolean("native_pending", false).putBoolean("native_pending_v2", false).commit(); Log.i(TAG, "First native GPU frame rendered: $backendName") }
            }
        } catch (t: Throwable) { fail("render: ${t.javaClass.simpleName}: ${t.message}"); return }
        if (dirtyFrames > 0) Choreographer.getInstance().postFrameCallback(this) else running = false
    }

    // ---- surface ------------------------------------------------------------------------------------------------
    override fun surfaceCreated(holder: SurfaceHolder) {
        guard("surfaceCreated") { swapChain = engine.createSwapChain(holder.surface); invalidate3d() }
    }

    override fun surfaceChanged(holder: SurfaceHolder, format: Int, w: Int, h: Int) { guard("surfaceChanged") { updateViewport(); invalidate3d() } }

    override fun surfaceDestroyed(holder: SurfaceHolder) {
        pause()
        try { swapChain?.let { engine.destroySwapChain(it); engine.flushAndWait() } } catch (t: Throwable) { Log.w(TAG, "surfaceDestroyed", t) }
        swapChain = null
    }

    fun trimMemory() { try { engine.flush() } catch (_: Throwable) {} }

    fun destroy() {
        pause()
        holder.removeCallback(this)
        failed = true
        try {
            clearMeshes()
            resourceLoader.destroy()
            assetLoader.destroy()
            materials.destroyMaterials()
            materials.destroy()
            scene.indirectLight = null
            engine.destroyIndirectLight(indirect)
            engine.lightManager.destroy(sun); EntityManager.get().destroy(sun)
            engine.destroyCameraComponent(cameraEntity); EntityManager.get().destroy(cameraEntity)
            engine.destroyView(view); engine.destroyScene(scene); engine.destroyRenderer(renderer)
            swapChain?.let { engine.destroySwapChain(it) }
            swapChain = null
            engine.destroy()
        } catch (t: Throwable) { Log.w(TAG, "destroy", t) }
    }

    companion object { private const val TAG = "BXFilament" }
}
