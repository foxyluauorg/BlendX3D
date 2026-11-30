package com.blendx3d.studio

import android.webkit.JavascriptInterface
import org.json.JSONObject

/** Bounded metadata mirror. No GPU resources or rendering side effects. */
class SceneMirror {
    @Volatile private var latest: String = ""
    internal fun snapshot(): String = latest
    @JavascriptInterface fun update(raw: String): Boolean {
        if (raw.length > 512000) return false
        return try {
            val data = JSONObject(raw)
            val meshes = data.getJSONArray("meshes")
            require(meshes.length() <= 512)
            val ids = HashSet<String>()
            fun matrix(a: org.json.JSONArray) {
                require(a.length() == 16)
                for (i in 0 until 16) require(a.getDouble(i).isFinite())
            }
            matrix(data.getJSONArray("camera"))
            for (i in 0 until meshes.length()) {
                val m = meshes.getJSONObject(i)
                val id = m.getString("id")
                require(id.isNotBlank() && id.length <= 80 && ids.add(id))
                matrix(m.getJSONArray("matrix"))
                require(m.getLong("vertices") in 0L..100000000L)
                val mat = m.getJSONObject("material")
                val color = mat.getJSONArray("color")
                require(color.length() == 3)
                for (k in 0..2) require(color.getDouble(k) in 0.0..1.0)
                require(mat.getDouble("roughness") in 0.0..1.0 && mat.getDouble("metalness") in 0.0..1.0)
                m.getBoolean("visible"); m.getBoolean("unsupported")
                m.optJSONObject("pbr")?.let { p ->
                    val e = p.getJSONArray("emissive"); require(e.length() == 3)
                    for (k in 0..2) require(e.getDouble(k) in 0.0..1.0)
                    require(p.getDouble("opacity") in 0.0..1.0 && p.getDouble("emissiveIntensity") in 0.0..20.0)
                    val maps = p.getJSONObject("maps"); val names = maps.keys()
                    while (names.hasNext()) require(maps.getString(names.next()).length <= 120)
                }
            }
            data.optJSONArray("lights")?.let { lights ->
                require(lights.length() <= 16)
                for (i in 0 until lights.length()) {
                    val l = lights.getJSONObject(i)
                    require(l.getString("type") in setOf("directional", "point", "spot", "ambient", "hemisphere"))
                    for (key in listOf("color", "position", "direction")) {
                        val a = l.getJSONArray(key); require(a.length() == 3)
                        for (k in 0..2) require(a.getDouble(k).isFinite())
                    }
                    require(l.getDouble("intensity") in 0.0..1000.0)
                }
            }
            data.optJSONObject("lens")?.let { require(it.getDouble("fov") in 5.0..150.0 && it.getDouble("near") > 0 && it.getDouble("far") > it.getDouble("near")) }
            latest = raw
            true
        } catch (_: Exception) { false }
    }
}
