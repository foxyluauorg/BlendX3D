package com.blendx3d.studio

import android.util.Base64
import android.webkit.JavascriptInterface

/** Bounded PNG texture store keyed by the HTML-side texture key. Pixels stay encoded; Filament decodes them. */
class TextureMirror {
    internal class Tex(val png: ByteArray)
    private val textures = HashMap<String, Tex>()
    private var bytes = 0L
    @Volatile internal var version = 0L; private set
    @Synchronized internal fun snapshot(): Map<String, Tex> = HashMap(textures)
    @Synchronized internal fun get(key: String): ByteArray? = textures[key]?.png
    @JavascriptInterface fun maxEdge(): Int = MemoryBudget.textureEdge
    @Synchronized @JavascriptInterface fun put(key: String, mime: String, encoded: String): Boolean {
        if (key.isBlank() || key.length > 120 || mime != "image/png" || encoded.length > 22369624) return false
        val data = try { Base64.decode(encoded, Base64.DEFAULT) } catch (_: IllegalArgumentException) { return false }
        if (data.size < 8 || data.size > 16 * 1024 * 1024) return false
        // PNG signature check: never hand arbitrary bytes to the native decoder.
        val sig = intArrayOf(0x89, 'P'.code, 'N'.code, 'G'.code, 0x0D, 0x0A, 0x1A, 0x0A)
        for (i in sig.indices) if ((data[i].toInt() and 0xFF) != sig[i]) return false
        val next = bytes - (textures[key]?.png?.size ?: 0) + data.size
        if (next > MemoryBudget.textureBytes || (!textures.containsKey(key) && textures.size >= 256)) return false
        textures[key] = Tex(data); bytes = next; version++
        return true
    }
    @Synchronized @JavascriptInterface fun remove(key: String): Boolean {
        bytes -= textures.remove(key)?.png?.size ?: 0; version++
        return true
    }
}
