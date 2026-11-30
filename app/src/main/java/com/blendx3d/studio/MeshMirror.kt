package com.blendx3d.studio

import android.webkit.JavascriptInterface
import org.json.JSONObject

/** CPU-side geometry mirror (positions, indices, optional normals and UVs); no rendering side effects. */
class MeshMirror {
    internal class Mesh(val vertices: FloatArray, val indices: IntArray, val normals: FloatArray? = null, val uvs: FloatArray? = null, val tag: String = "") {
        val bytes: Long get() = 4L * (vertices.size + indices.size + (normals?.size ?: 0) + (uvs?.size ?: 0))
    }
    @Synchronized internal fun snapshot(): Map<String, Mesh> = HashMap(meshes)
    private val meshes = HashMap<String, Mesh>()
    private var bytes = 0L
    @Volatile internal var version = 0L; private set
    private fun floats(a: org.json.JSONArray, expected: Int): FloatArray {
        require(a.length() == expected)
        return FloatArray(expected) { a.getDouble(it).toFloat().also { x -> require(x.isFinite()) } }
    }
    /** Untagged put (kept for older callers). */
    @JavascriptInterface fun put(id: String, raw: String): Boolean = putTagged(id, raw, "")
    /** [tag] is the JS-side geometry signature; the native renderer echoes it back once exactly this geometry is on screen. */
    @Synchronized @JavascriptInterface fun putTagged(id: String, raw: String, tag: String): Boolean {
        if (id.isBlank() || id.length > 80 || raw.length > 8000000 || tag.length > 256) return false
        return try {
            val obj = JSONObject(raw)
            val v = obj.getJSONArray("vertices")
            val t = obj.getJSONArray("indices")
            require(v.length() in 9..90000 && v.length() % 3 == 0)
            require(t.length() in 3..180000 && t.length() % 3 == 0)
            val normals = obj.optJSONArray("normals")?.let { floats(it, v.length()) }
            val uvs = obj.optJSONArray("uvs")?.let { floats(it, v.length() / 3 * 2) }
            val size = 4L * (v.length() + t.length() + (normals?.size ?: 0) + (uvs?.size ?: 0))
            val next = bytes - (meshes[id]?.bytes ?: 0L) + size
            require(next <= MemoryBudget.meshBytes && (meshes.containsKey(id) || meshes.size < 512))
            val vertices = FloatArray(v.length()) { v.getDouble(it).toFloat().also { x -> require(x.isFinite()) } }
            val indices = IntArray(t.length()) { val x = t.getDouble(it); require(x >= 0 && x < vertices.size / 3 && x == x.toInt().toDouble()); x.toInt() }
            meshes[id] = Mesh(vertices, indices, normals, uvs, tag)
            bytes = next; version++
            true
        } catch (_: Exception) { false }
    }
    @Synchronized @JavascriptInterface fun remove(id: String): Boolean {
        bytes -= meshes.remove(id)?.bytes ?: 0L; version++
        return true
    }
}
