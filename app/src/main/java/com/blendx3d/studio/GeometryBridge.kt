package com.blendx3d.studio

import android.webkit.JavascriptInterface
import org.json.JSONArray

/** Bounded, geometry-only interface; no file or system access. */
class GeometryBridge {
    @JavascriptInterface
    fun normals(positions: String, indices: String): String? {
        if (positions.length > 2000000 || indices.length > 1000000) return null
        return try {
            if (!NativeGeometry.available) return null
            val p = JSONArray(positions)
            val i = JSONArray(indices)
            if (p.length() > 90000 || i.length() > 180000 || p.length()%3 != 0 || i.length()%3 != 0) return null
            val vertices = FloatArray(p.length()) { (p.get(it) as Number).toFloat().also { v -> require(v.isFinite()) } }
            val faces = IntArray(i.length()) { (i.get(it) as Number).toDouble().let { v -> require(v >= 0 && v < vertices.size/3 && v % 1 == 0.0); v.toInt() } }
            val result = NativeGeometry.normals(vertices, faces) ?: return null
            JSONArray().apply { result.forEach { put(it.toDouble()) } }.toString()
        } catch (_: Exception) { null } catch (_: LinkageError) { null }
    }
}
