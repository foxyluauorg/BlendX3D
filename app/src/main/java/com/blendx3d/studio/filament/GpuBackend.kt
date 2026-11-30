package com.blendx3d.studio.filament

import android.content.Context
import android.content.pm.PackageManager
import com.google.android.filament.Engine

/**
 * Vulkan-first backend selection with OpenGL ES fallback.
 * A persisted "attempt in progress" flag protects against drivers that crash the process (not just throw):
 * if the previous Vulkan attempt never rendered a frame, the next launch uses OpenGL ES.
 */
internal object GpuBackend {
    private const val PREFS = "bx_gpu"
    private const val KEY_PENDING = "vulkan_attempt_pending"
    private const val KEY_FORCE_GL = "force_gles"
    @Volatile var active: Engine.Backend = Engine.Backend.OPENGL; private set
    @Volatile var lastError: String? = null; private set

    fun vulkanCapable(context: Context): Boolean {
        val pm = context.packageManager
        // Vulkan 1.1+ (0x401000) hardware level; plain 1.0 devices are too driver-fragile for Filament.
        return pm.hasSystemFeature(PackageManager.FEATURE_VULKAN_HARDWARE_VERSION, 0x401000) &&
               pm.hasSystemFeature(PackageManager.FEATURE_VULKAN_HARDWARE_LEVEL, 0)
    }
    fun forceGles(context: Context, force: Boolean) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_FORCE_GL, force).putBoolean(KEY_PENDING, false).apply()
    }
    fun isForcedGles(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_FORCE_GL, false)

    fun createEngine(context: Context): Engine {
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val crashedLastTime = prefs.getBoolean(KEY_PENDING, false)
        if (crashedLastTime) { lastError = "Vulkan did not complete a frame last launch; using OpenGL ES"; prefs.edit().putBoolean(KEY_FORCE_GL, true).putBoolean(KEY_PENDING, false).commit() }
        val tryVulkan = vulkanCapable(context) && !prefs.getBoolean(KEY_FORCE_GL, false)
        if (tryVulkan) {
            prefs.edit().putBoolean(KEY_PENDING, true).commit() // synchronous: must survive a native crash
            try {
                val e = Engine.Builder().backend(Engine.Backend.VULKAN).build()
                active = Engine.Backend.VULKAN
                return e
            } catch (t: Throwable) {
                lastError = "Vulkan init failed: ${t.message}"
                prefs.edit().putBoolean(KEY_PENDING, false).apply()
            }
        }
        val e = Engine.Builder().backend(Engine.Backend.OPENGL).build()
        active = Engine.Backend.OPENGL
        return e
    }
    /** Call after the first frame was presented successfully. */
    fun confirmFirstFrame(context: Context) {
        if (active == Engine.Backend.VULKAN) context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_PENDING, false).apply()
    }
    /** Call when a presented frame fails persistently on Vulkan so the next launch avoids it. */
    fun markVulkanBad(context: Context, reason: String) {
        lastError = reason
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_FORCE_GL, true).putBoolean(KEY_PENDING, false).apply()
    }
    val label: String get() = if (active == Engine.Backend.VULKAN) "Vulkan" else "OpenGL ES"
}
