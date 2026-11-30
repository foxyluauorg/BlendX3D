package com.blendx3d.studio

import android.app.ActivityManager
import android.content.Context

/** Device-tier dependent limits so low-memory phones degrade gracefully instead of crashing. */
object MemoryBudget {
    enum class Tier { LOW, MID, HIGH }
    @Volatile var tier: Tier = Tier.MID; private set
    val meshBytes: Long get() = when (tier) { Tier.LOW -> 16L; Tier.MID -> 32L; Tier.HIGH -> 64L } * 1024 * 1024
    val textureBytes: Long get() = when (tier) { Tier.LOW -> 48L; Tier.MID -> 128L; Tier.HIGH -> 256L } * 1024 * 1024
    val textureEdge: Int get() = when (tier) { Tier.LOW -> 512; Tier.MID -> 1024; Tier.HIGH -> 2048 }
    val iblSize: Int get() = when (tier) { Tier.LOW -> 64; Tier.MID -> 128; Tier.HIGH -> 256 }
    val iblSamples: Int get() = when (tier) { Tier.LOW -> 48; Tier.MID -> 96; Tier.HIGH -> 160 }
    val shadowMap: Int get() = when (tier) { Tier.LOW -> 512; Tier.MID -> 1024; Tier.HIGH -> 2048 }
    fun init(context: Context) {
        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val info = ActivityManager.MemoryInfo().also { am.getMemoryInfo(it) }
        val totalMb = info.totalMem / (1024 * 1024)
        tier = when {
            am.isLowRamDevice || am.memoryClass < 192 || totalMb < 3000 -> Tier.LOW
            am.memoryClass >= 384 && totalMb >= 7000 -> Tier.HIGH
            else -> Tier.MID
        }
    }
}
