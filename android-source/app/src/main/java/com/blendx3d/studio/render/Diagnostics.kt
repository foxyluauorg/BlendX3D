package com.blendx3d.studio.render

import android.app.ActivityManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import android.os.Debug
import org.json.JSONArray
import org.json.JSONObject

/** Memory + device diagnostics. Cheap to call; the expensive PSS query is rate-limited. */
object Diagnostics {
    private var lastPssMs = 0L
    private var cachedPssKb = 0

    fun memory(ctx: Context): JSONObject {
        val rt = Runtime.getRuntime()
        val now = System.currentTimeMillis()
        if (now - lastPssMs > 2000) {
            lastPssMs = now
            val mi = Debug.MemoryInfo(); Debug.getMemoryInfo(mi); cachedPssKb = mi.totalPss
        }
        val am = ctx.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        val sys = ActivityManager.MemoryInfo().also { am.getMemoryInfo(it) }
        return JSONObject()
            .put("javaHeapMb", (rt.totalMemory() - rt.freeMemory()) shr 20)
            .put("javaMaxMb", rt.maxMemory() shr 20)
            .put("nativeHeapMb", Debug.getNativeHeapAllocatedSize() shr 20)
            .put("pssMb", cachedPssKb / 1024)
            .put("sysAvailMb", sys.availMem shr 20)
            .put("sysTotalMb", sys.totalMem shr 20)
            .put("lowMemory", sys.lowMemory)
    }

    fun device(ctx: Context): JSONObject {
        val pm = ctx.packageManager
        val vk = if (Build.VERSION.SDK_INT >= 24) pm.systemAvailableFeatures.firstOrNull { it.name == PackageManager.FEATURE_VULKAN_HARDWARE_VERSION }?.version ?: 0 else 0
        return JSONObject()
            .put("model", "${Build.MANUFACTURER} ${Build.MODEL}").put("sdk", Build.VERSION.SDK_INT)
            .put("abis", JSONArray(Build.SUPPORTED_ABIS.toList()))
            .put("cores", Runtime.getRuntime().availableProcessors())
            .put("vulkanHardwareVersion", "0x" + Integer.toHexString(vk))
            .put("vulkanSupportedByApp", DeviceTier.vulkanSupported(ctx))
    }
}
