package com.blendx3d.studio.io

import android.content.ContentValues
import android.content.Context
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import java.io.File
import java.io.IOException

/** Saves files where the user can actually reach them (Downloads / Pictures) without storage permissions. */
object PublicStorage {
    fun saveBytes(context: Context, fileName: String, mime: String, bytes: ByteArray, pictures: Boolean = false): String {
        val folder = "BlendX3D"
        if (Build.VERSION.SDK_INT >= 29) {
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, fileName)
                put(MediaStore.MediaColumns.MIME_TYPE, mime)
                put(MediaStore.MediaColumns.RELATIVE_PATH, (if (pictures) Environment.DIRECTORY_PICTURES else Environment.DIRECTORY_DOWNLOADS) + "/" + folder)
            }
            val collection = if (pictures) MediaStore.Images.Media.EXTERNAL_CONTENT_URI else MediaStore.Downloads.EXTERNAL_CONTENT_URI
            val uri = context.contentResolver.insert(collection, values) ?: throw IOException("Cannot create $fileName")
            val stream = context.contentResolver.openOutputStream(uri) ?: throw IOException("Cannot open $fileName")
            stream.use { it.write(bytes) }
            return (if (pictures) "Pictures/" else "Download/") + folder + "/" + fileName
        }
        val base = context.getExternalFilesDir(null) ?: context.filesDir
        val dir = File(base, folder).apply { mkdirs() }
        File(dir, fileName).writeBytes(bytes)
        return dir.absolutePath + "/" + fileName
    }

    fun safeName(raw: String): String {
        val cleaned = raw.trim().replace(Regex("[^A-Za-z0-9._ -]"), "_")
        return if (cleaned.isEmpty()) "Untitled" else cleaned
    }
}
