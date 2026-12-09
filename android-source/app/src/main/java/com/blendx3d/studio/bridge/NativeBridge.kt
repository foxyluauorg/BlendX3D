package com.blendx3d.studio.bridge

import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import android.webkit.WebView
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.blendx3d.studio.nativecore.NativeGeometry
import com.blendx3d.studio.render.Diagnostics
import com.blendx3d.studio.render.FilamentViewport
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicLong

/**
 * Secure JavaScript <-> native bridge.
 *  - Uses WebMessageListener (NOT addJavascriptInterface): only the exact asset origin may talk to it, main frame only.
 *  - Strict command whitelist; every field is type/range/size validated; unknown commands are rejected.
 *  - No file-system paths, URLs or reflection are accepted from JavaScript.
 */
class NativeBridge(
    private val ctx: Context,
    private val viewport: FilamentViewport?,
    private val actions: Actions
) {
    interface Actions {
        fun openClassicEditor()
        fun saveFile(name: String, bytes: ByteArray)
    }

    private val ui = Handler(Looper.getMainLooper())
    private val workers = Executors.newFixedThreadPool(if (com.blendx3d.studio.render.DeviceTier.detect(ctx) == com.blendx3d.studio.render.Tier.LOW) 1 else 2) { r -> Thread(r, "bx-geo").apply { isDaemon = true } }
    private val tickets = ConcurrentHashMap<String, AtomicLong>()
    private val matrices = HashMap<String, FloatArray>()   // main thread only
    private class Upload(val name: String, val out: ByteArrayOutputStream = ByteArrayOutputStream())
    private val uploads = HashMap<String, Upload>()
    private var uploadBytes = 0L
    @Volatile private var reply: JavaScriptReplyProxy? = null
    private var statsOn = false
    private val uploadCount = java.util.concurrent.atomic.AtomicLong()
    private val uploadBytes2 = java.util.concurrent.atomic.AtomicLong()
    private val buildNanos = java.util.concurrent.atomic.AtomicLong()

    fun install(web: WebView): Boolean {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            Log.w(TAG, "WEB_MESSAGE_LISTENER unsupported: bridge disabled (HTML UI runs standalone)")
            return false
        }
        viewport?.onFatal = { msg -> send(JSONObject().put("ev", "fatal").put("msg", msg)) }
        WebViewCompat.addWebMessageListener(web, JS_OBJECT, setOf(ORIGIN)) { _, msg, origin, isMainFrame, proxy ->
            if (!isMainFrame || !originOk(origin)) return@addWebMessageListener
            reply = proxy
            onMessage(msg)
        }
        return true
    }

    private fun originOk(o: Uri) = o.scheme == "https" && o.host == HOST

    fun destroy() { workers.shutdownNow(); statsOn = false; uploads.clear() }

    // ---------------------------------------------------------------------------------------------------------------
    private fun onMessage(m: WebMessageCompat) {
        if (m.type != WebMessageCompat.TYPE_STRING) return
        val text = m.data ?: return
        if (text.length > MAX_MESSAGE_CHARS) { send(JSONObject().put("ev", "error").put("msg", "message too large")); return }
        if (text.length < 8192) dispatch(text) else workers.execute { dispatch(text) }
    }

    private fun dispatch(text: String) {
        try {
            val o = JSONObject(text)
            val cmd = o.optString("cmd")
            val seq = o.optLong("seq", -1)
            when (cmd) {
                "hello" -> ui.post { send(caps(seq)) }
                "cam" -> { val c = parseCam(o); ui.post { viewport?.setCamera(c.model, c.proj, c.near, c.far, c.rect, c.bg) } }
                "mesh" -> handleMesh(o)
                "xf" -> {
                    val items = o.getJSONArray("items")
                    if (items.length() > 2048) throw IllegalArgumentException("too many items")
                    val list = (0 until items.length()).map { val it = items.getJSONObject(it); checkId(it.getString("id")) to mat16(it.getJSONArray("m")) }
                    ui.post { list.forEach { (id, mm) -> matrices[id] = mm; viewport?.setTransform(id, mm) } }
                }
                "del" -> { val id = checkId(o.getString("id")); ticket(id).incrementAndGet()
                    ui.post { matrices.remove(id); viewport?.removeMesh(id) } }
                "clear" -> { tickets.values.forEach { it.incrementAndGet() }; ui.post { matrices.clear(); viewport?.clearMeshes() } }
                "quality" -> {
                    val q = o.optString("level", "auto")
                    ui.post {
                        when (q) {
                            "auto" -> viewport?.setQuality(null, true)
                            "low" -> viewport?.setQuality(0, false)
                            "mid" -> viewport?.setQuality(1, false)
                            "high" -> viewport?.setQuality(2, false)
                            else -> {}
                        }
                        send(caps(seq))
                    }
                }
                "stats" -> ui.post { send(stats(seq)) }
                "diag" -> ui.post { send(diag(seq)) }
                "topo" -> handleTopo(o)
                "watchStats" -> ui.post { val wasOn = statsOn; statsOn = o.optBoolean("on", true); if (statsOn && !wasOn) pumpStats() }
                "openClassic" -> ui.post { actions.openClassicEditor() }
                "fileBegin" -> { val fid = checkId(o.getString("fid")); val name = safeName(o.getString("name"))
                    ui.post { if (uploads.size >= 4) uploads.clear(); uploads[fid] = Upload(name) } }
                "fileChunk" -> { val fid = checkId(o.getString("fid")); val bytes = Base64.decode(o.getString("b64"), Base64.NO_WRAP)
                    ui.post {
                        val u = uploads[fid] ?: return@post
                        uploadBytes += bytes.size
                        if (u.out.size() + bytes.size > MAX_FILE_BYTES) { uploads.remove(fid); send(JSONObject().put("ev", "error").put("msg", "file too large")); return@post }
                        u.out.write(bytes)
                    } }
                "fileEnd" -> { val fid = checkId(o.getString("fid"))
                    ui.post { val u = uploads.remove(fid) ?: return@post; actions.saveFile(u.name, u.out.toByteArray()) } }
                else -> ui.post { send(JSONObject().put("ev", "error").put("msg", "unknown command").put("seq", seq)) }
            }
        } catch (t: Throwable) {
            Log.w(TAG, "bridge rejected message: ${t.message}")
            ui.post { send(JSONObject().put("ev", "error").put("msg", "invalid message: ${t.javaClass.simpleName}")) }
        }
    }

    // ---- mesh ---------------------------------------------------------------------------------------------------
    private fun handleMesh(o: JSONObject) {
        val id = checkId(o.getString("id"))
        val rev = o.optLong("rev", 0)
        val pos = floats(o.getString("pos"))
        if (pos.isEmpty() || pos.size % 3 != 0 || pos.size > MAX_VERTS * 3) throw IllegalArgumentException("bad positions")
        val idx = if (o.has("idx")) ints(o.getString("idx")) else null
        if (idx != null && (idx.size % 3 != 0 || idx.size > MAX_INDICES)) throw IllegalArgumentException("bad indices")
        val crease = o.optDouble("crease", 50.0).toFloat().coerceIn(0f, 180f)
        val mat = o.getJSONArray("mat").let { a ->
            if (a.length() != 6) throw IllegalArgumentException("mat needs 6 values")
            FloatArray(6) { i -> a.getDouble(i).toFloat().also { v -> if (!v.isFinite()) throw IllegalArgumentException("bad mat") }.coerceIn(0f, 1f) }
        }
        val m = if (o.has("m")) mat16(o.getJSONArray("m")) else null
        val t = ticket(id).incrementAndGet()
        // Content hash from the page (if given) lets identical geometry across objects share one native build (CPU only).
        val hex = o.optString("h", "")
        val shared = HEX16.matches(hex)
        val key = if (shared) (java.lang.Long.parseUnsignedLong(hex, 16) or 1L) else id.hashCode().toLong() + 1
        val keyRev = if (shared) 0L else rev
        if (!(viewport != null && NativeGeometry.available)) { ui.post { send(JSONObject().put("ev", "meshError").put("id", id).put("msg", "native geometry library not loaded")) }; return }
        val t0 = System.nanoTime()
        val glb = NativeGeometry.nativeBuildGlbTriangles(key, keyRev, pos, idx, crease, 1e-5f, mat, true)
        val ms = (System.nanoTime() - t0) / 1e6
        if (glb == null) { val e = NativeGeometry.lastError; ui.post { send(JSONObject().put("ev", "meshError").put("id", id).put("rev", rev).put("msg", e)) }; return }
        if (ticket(id).get() != t) return  // superseded by a newer upload / delete
        val tris = (idx?.size ?: pos.size / 3) / 3
        ui.post {
            if (ticket(id).get() != t) return@post
            if (m != null) matrices[id] = m
            val ok = viewport?.upsertMesh(id, glb, matrices[id], tris) ?: false
            if (ok) {
                uploadCount.incrementAndGet(); uploadBytes2.addAndGet(glb.size.toLong()); buildNanos.addAndGet((ms * 1e6).toLong())
                send(JSONObject().put("ev", "meshReady").put("id", id).put("rev", rev).put("bytes", glb.size).put("ms", ms))
            } else send(JSONObject().put("ev", "meshError").put("id", id).put("rev", rev).put("msg", "renderer rejected mesh"))
        }
    }

    // ---- topology (first modelling service moved to C++) ----------------------------------------------------------
    private fun handleTopo(o: JSONObject) {
        val seq = o.optLong("seq", -1)
        val pos = floats(o.getString("pos"))
        if (pos.isEmpty() || pos.size % 3 != 0 || pos.size > MAX_VERTS * 3) throw IllegalArgumentException("bad positions")
        val idx = if (o.has("idx")) ints(o.getString("idx")) else null
        if (idx != null && (idx.size % 3 != 0 || idx.size > MAX_INDICES)) throw IllegalArgumentException("bad indices")
        if (!NativeGeometry.available) throw IllegalStateException("native geometry library not loaded")
        val r = NativeGeometry.nativeAnalyzeTriangles(pos, idx, 1e-5f)
        val out = JSONObject().put("ev", "topo").put("seq", seq)
        if (r == null) out.put("error", NativeGeometry.lastError)
        else out.put("vertices", r[0]).put("edges", r[1]).put("faces", r[2]).put("triangles", r[3]).put("boundaryEdges", r[6])
            .put("nonManifoldEdges", r[7]).put("components", r[8]).put("euler", r[9]).put("closed", r[10] == 1).put("manifold", r[11] == 1)
        ui.post { send(out) }
    }

    private class Cam(val model: FloatArray, val proj: DoubleArray, val near: Double, val far: Double, val rect: IntArray, val bg: FloatArray)
    private fun parseCam(o: JSONObject): Cam {
        val model = mat16(o.getJSONArray("m"))
        val p = o.getJSONArray("p"); if (p.length() != 16) throw IllegalArgumentException("p")
        val proj = DoubleArray(16) { p.getDouble(it).also { v -> if (!v.isFinite()) throw IllegalArgumentException("p") } }
        val near = o.getDouble("n"); val far = o.getDouble("f")
        if (!(near > 0 && far > near && far.isFinite())) throw IllegalArgumentException("near/far")
        val r = o.getJSONArray("r"); if (r.length() != 4) throw IllegalArgumentException("r")
        val rect = IntArray(4) { r.getInt(it).also { v -> if (v < 0 || v > 16384) throw IllegalArgumentException("rect") } }
        val b = o.getJSONArray("bg"); if (b.length() != 3) throw IllegalArgumentException("bg")
        val bg = FloatArray(3) { b.getDouble(it).toFloat().coerceIn(0f, 1f) }
        return Cam(model, proj, near, far, rect, bg)
    }

    // ---- helpers ------------------------------------------------------------------------------------------------
    private fun ticket(id: String) = tickets.getOrPut(id) { AtomicLong() }
    private fun checkId(s: String): String { if (!ID_RE.matches(s)) throw IllegalArgumentException("bad id"); return s }
    private fun safeName(s: String): String = s.replace(Regex("[^A-Za-z0-9._ -]"), "_").take(96).ifBlank { "export.bin" }
    private fun mat16(a: JSONArray): FloatArray {
        if (a.length() != 16) throw IllegalArgumentException("matrix needs 16 values")
        return FloatArray(16) { a.getDouble(it).toFloat().also { v -> if (!v.isFinite()) throw IllegalArgumentException("non-finite matrix") } }
    }
    private fun floats(b64: String): FloatArray {
        val raw = Base64.decode(b64, Base64.NO_WRAP)
        if (raw.size % 4 != 0) throw IllegalArgumentException("float data misaligned")
        val out = FloatArray(raw.size / 4)
        ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer().get(out)
        for (v in out) if (!v.isFinite()) throw IllegalArgumentException("non-finite position")
        return out
    }
    private fun ints(b64: String): IntArray {
        val raw = Base64.decode(b64, Base64.NO_WRAP)
        if (raw.size % 4 != 0) throw IllegalArgumentException("index data misaligned")
        val out = IntArray(raw.size / 4)
        ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN).asIntBuffer().get(out)
        return out
    }

    private fun caps(seq: Long) = JSONObject().put("ev", "caps").put("seq", seq).put("protocol", PROTOCOL)
        .put("viewport", viewport != null).put("backend", viewport?.backendName ?: "none")
        .put("tier", viewport?.tier?.name ?: "NONE").put("quality", viewport?.qualityLevel ?: -1)
        .put("nativeGeometry", NativeGeometry.available).put("meshopt", NativeGeometry.available && NativeGeometry.hasMeshopt)

    private fun stats(seq: Long): JSONObject {
        val cs = if (NativeGeometry.available) NativeGeometry.nativeCacheStats() else longArrayOf(0, 0)
        val n = uploadCount.get()
        return JSONObject().put("ev", "stats").put("seq", seq).put("fps", viewport?.fps() ?: 0.0)
            .put("frameMs", viewport?.frameMs() ?: 0.0).put("worstMs", viewport?.worstFrameMs() ?: 0.0)
            .put("dropped", viewport?.droppedFrames ?: 0L).put("frames", viewport?.framesRendered ?: 0L)
            .put("meshes", viewport?.meshCount() ?: 0).put("tris", viewport?.triangleCount() ?: 0L)
            .put("cacheBytes", cs[0]).put("cacheEntries", cs[1])
            .put("uploads", n).put("uploadMb", uploadBytes2.get() / 1048576.0).put("buildMsAvg", if (n > 0) buildNanos.get() / 1e6 / n else 0.0)
            .put("quality", viewport?.qualityLevel ?: -1).put("mem", Diagnostics.memory(ctx))
    }

    private fun diag(seq: Long): JSONObject = caps(seq).put("ev", "diag").put("device", Diagnostics.device(ctx))
        .put("viewportFailed", viewport?.failed ?: false)

    private fun pumpStats() {
        if (!statsOn) return
        send(stats(-1))
        ui.postDelayed({ pumpStats() }, 1000)
    }

    fun trimMemory() { if (NativeGeometry.available) NativeGeometry.nativeCacheTrim(8L shl 20); viewport?.trimMemory() }

    private fun send(o: JSONObject) { try { reply?.postMessage(o.toString()) } catch (t: Throwable) { Log.w(TAG, "reply failed", t) } }

    companion object {
        const val TAG = "BXBridge"
        const val HOST = "appassets.androidplatform.net"
        const val ORIGIN = "https://$HOST"
        const val JS_OBJECT = "BXNative"
        const val PROTOCOL = 1
        private val ID_RE = Regex("^[A-Za-z0-9_-]{1,64}$")
        private val HEX16 = Regex("^[0-9a-f]{16}$")
        private const val MAX_MESSAGE_CHARS = 64 * 1024 * 1024
        private const val MAX_VERTS = 4_000_000
        private const val MAX_INDICES = 12_000_000
        private const val MAX_FILE_BYTES = 256 * 1024 * 1024
    }
}
