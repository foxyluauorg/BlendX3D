package com.blendx3d.studio.render

import android.app.ActivityManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.view.Display

enum class Tier { LOW, MID, HIGH }

/** Rendering settings per quality level. level: 0 = lowest .. 2 = highest. */
data class QualityProfile(
    val msaaSamples: Int, val fxaa: Boolean, val shadows: Boolean,
    val dynMinScale: Float, val dynMaxScale: Float, val frameInterval: Int
)

object DeviceTier {
    fun detect(ctx: Context): Tier {
        val am = ctx.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val mi = ActivityManager.MemoryInfo().also { am.getMemoryInfo(it) }
        val gb = mi.totalMem / (1024.0 * 1024 * 1024)
        val cores = Runtime.getRuntime().availableProcessors()
        return when {
            am.isLowRamDevice || gb < 3.2 || am.memoryClass < 192 || Build.VERSION.SDK_INT < 28 -> Tier.LOW
            gb >= 7.0 && cores >= 8 && am.memoryClass >= 384 -> Tier.HIGH
            else -> Tier.MID
        }
    }

    fun levelFor(tier: Tier) = when (tier) { Tier.LOW -> 0; Tier.MID -> 1; Tier.HIGH -> 2 }

    fun profile(level: Int, displayHz: Float): QualityProfile {
        // On a 60 Hz panel interval=2 gives the stable 30 FPS target for low-end devices.
        val halfRate = if (displayHz >= 55f) 2 else 1
        return when (level.coerceIn(0, 2)) {
            0 -> QualityProfile(1, false, false, 0.5f, 0.65f, halfRate)
            1 -> QualityProfile(1, true, true, 0.65f, 1.0f, 1)
            else -> QualityProfile(4, false, true, 0.8f, 1.0f, 1)
        }
    }

    /** Vulkan 1.1 hardware level (0x401000) is required; anything else uses OpenGL ES 3. */
    fun vulkanSupported(ctx: Context): Boolean =
        Build.VERSION.SDK_INT >= 29 &&
            ctx.packageManager.hasSystemFeature(PackageManager.FEATURE_VULKAN_HARDWARE_VERSION, 0x401000)

    @Suppress("unused")
    fun refreshRate(display: Display?): Float = display?.refreshRate ?: 60f
}
