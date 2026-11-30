package com.blendx3d.studio

import android.webkit.JavascriptInterface
import org.json.JSONArray
import org.json.JSONObject

/** One object's per-frame state from the HTML scene (fast path). Ids are the stable Three.js uuids. */
internal class ObjectDelta(val id: String, val visible: Boolean, val matrix: FloatArray)

/** Per-frame camera + deltas from the HTML scene. [projection] is already cropped to the native viewport rectangle. */
internal class ViewportFrame(val camera: FloatArray, val projection: DoubleArray, val near: Double, val far: Double, val deltas: List<ObjectDelta>)

/** What the activity offers to the JS command router. Everything is invoked off the UI thread; implementations must post. */
internal interface NativeHost {
    val viewportAvailable: Boolean
    val backendLabel: String
    fun layoutViewport(x: Int, y: Int, w: Int, h: Int, windowW: Int, windowH: Int): Boolean
    fun applyFrame(frame: ViewportFrame)
    fun pickHdri(): Boolean
    fun clearHdri(): Boolean
    fun stats(): JSONObject
}

/**
 * The single JavaScript -> Kotlin -> C++ entry point (`BXNativeBridge`). The HTML scene is the only authoritative scene;
 * this class never keeps a second scene, it only validates, routes and forwards.
 */
internal class NativeBridge(private val host: NativeHost) {
    companion object {
        /** Pure parsing/validation (host-testable in principle, no Android types besides org.json). */
        fun parseFrame(raw: String): ViewportFrame? {
            if (raw.length > 4_000_000) return null
            return try {
                val o = JSONObject(raw)
                val c = o.getJSONArray("c"); val p = o.getJSONArray("p")
                if (c.length() != 16 || p.length() != 16) return null
                val cam = FloatArray(16) { c.getDouble(it).toFloat() }
                val proj = DoubleArray(16) { p.getDouble(it) }
                if (!cam.all { it.isFinite() } || !proj.all { it.isFinite() }) return null
                val near = o.getDouble("n"); val far = o.getDouble("f")
                if (!(near > 0.0 && far > near && far.isFinite())) return null
                val ch = o.optJSONArray("ch") ?: JSONArray()
                if (ch.length() > 512) return null
                val deltas = ArrayList<ObjectDelta>(ch.length())
                for (i in 0 until ch.length()) {
                    val e = ch.getJSONArray(i)
                    val id = e.getString(0)
                    if (id.isBlank() || id.length > 80) return null
                    val m = e.getJSONArray(2)
                    if (m.length() != 16) return null
                    val mat = FloatArray(16) { m.getDouble(it).toFloat() }
                    if (!mat.all { it.isFinite() }) return null
                    deltas.add(ObjectDelta(id, e.getInt(1) != 0, mat))
                }
                ViewportFrame(cam, proj, near, far, deltas)
            } catch (_: Exception) { null }
        }
    }

    /** Viewport rectangle in CSS px relative to the window: {x,y,w,h,ww,wh}. */
    @JavascriptInterface fun viewport(raw: String): Boolean {
        if (raw.length > 400) return false
        return try {
            val o = JSONObject(raw)
            val ww = o.getInt("ww"); val wh = o.getInt("wh")
            val x = o.getInt("x"); val y = o.getInt("y"); val w = o.getInt("w"); val h = o.getInt("h")
            if (ww !in 1..20000 || wh !in 1..20000 || x < 0 || y < 0 || w < 1 || h < 1 || x + w > ww || y + h > wh) return false
            host.viewportAvailable && host.layoutViewport(x, y, w, h, ww, wh)
        } catch (_: Exception) { false }
    }

    @JavascriptInterface fun frame(raw: String): Boolean {
        val f = parseFrame(raw) ?: return false
        if (!host.viewportAvailable) return false
        host.applyFrame(f); return true
    }

    /** Command router. Reply is always a JSON object: {ok:true,result:...} or {ok:false,error:"..."}. */
    @JavascriptInterface fun command(name: String, args: String): String {
        fun ok(result: Any?) = JSONObject().put("ok", true).put("result", result ?: JSONObject.NULL).toString()
        fun fail(msg: String) = JSONObject().put("ok", false).put("error", msg).toString()
        if (name.length > 64 || args.length > 4_000_000) return fail("rejected")
        return try {
            when (name) {
                "native.caps" -> ok(JSONObject()
                    .put("viewport", host.viewportAvailable)
                    .put("backend", host.backendLabel)
                    .put("geometry", NativeGeometry.available))
                "geometry.normals" -> {
                    val a = JSONObject(args)
                    val raw = GeometryBridge().normals(a.getJSONArray("positions").toString(), a.getJSONArray("indices").toString())
                    if (raw == null) fail("normals unavailable") else ok(JSONArray(raw))
                }
                "hdri.pick" -> if (host.viewportAvailable && host.pickHdri()) ok(true) else fail("native viewport unavailable")
                "hdri.clear" -> if (host.viewportAvailable && host.clearHdri()) ok(true) else fail("native viewport unavailable")
                "viewport.stats" -> ok(host.stats())
                else -> if (name.startsWith("edit.")) ok(EditingBridge.execute(name, JSONObject(args))) else fail("unknown command")
            }
        } catch (e: Exception) { fail(e.message ?: "error") }
    }
}
