package com.blendx3d.studio.io

import android.content.Context
import com.blendx3d.studio.engine.Scene
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Version history, autosave rotation and crash-recovery helpers. */
object VersionStore {
    private const val MAX_VERSIONS = 30

    data class VersionInfo(val file: File, val label: String, val time: Long)

    private fun dir(context: Context): File = File(context.filesDir, "versions").apply { mkdirs() }

    fun atomicSave(scene: Scene, target: File) {
        target.parentFile?.mkdirs()
        val tmp = File(target.parentFile, target.name + ".tmp")
        tmp.writeText(BlendX3DFormat.serialize(scene), Charsets.UTF_8)
        if (target.exists()) target.delete()
        if (!tmp.renameTo(target)) {
            target.writeText(tmp.readText(Charsets.UTF_8), Charsets.UTF_8)
            tmp.delete()
        }
    }

    fun saveVersion(context: Context, scene: Scene, label: String): File {
        val stamp = System.currentTimeMillis()
        val file = File(dir(context), "${stamp}__${PublicStorage.safeName(label).replace(' ', '_')}${BlendX3DFormat.EXTENSION}")
        atomicSave(scene, file)
        prune(context)
        return file
    }

    fun list(context: Context): List<VersionInfo> {
        val files = dir(context).listFiles { f -> f.name.endsWith(BlendX3DFormat.EXTENSION) } ?: return emptyList()
        return files.map { f ->
            val base = f.name.removeSuffix(BlendX3DFormat.EXTENSION)
            val stamp = base.substringBefore("__").toLongOrNull() ?: f.lastModified()
            val label = base.substringAfter("__", base).replace('_', ' ')
            VersionInfo(f, label, stamp)
        }.sortedByDescending { it.time }
    }

    private fun prune(context: Context) {
        val all = list(context)
        for (i in MAX_VERSIONS until all.size) all[i].file.delete()
    }

    fun formatTime(ms: Long): String = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(Date(ms))

    fun autosaveFile(context: Context): File = File(context.filesDir, "autosave${BlendX3DFormat.EXTENSION}")
    fun autosavePrevFile(context: Context): File = File(context.filesDir, "autosave.prev${BlendX3DFormat.EXTENSION}")
    fun lockFile(context: Context): File = File(context.filesDir, "session.lock")

    /** Keeps the previous autosave as a fallback, then writes the new one atomically. */
    fun rotatingAutosave(context: Context, scene: Scene) {
        val cur = autosaveFile(context)
        if (cur.exists() && cur.length() > 20L) {
            val prev = autosavePrevFile(context)
            try {
                prev.writeBytes(cur.readBytes())
            } catch (_: Exception) {
            }
        }
        atomicSave(scene, cur)
    }
}
