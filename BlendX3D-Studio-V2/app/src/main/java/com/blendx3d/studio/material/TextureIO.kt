package com.blendx3d.studio.material

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Base64
import java.io.ByteArrayOutputStream

object TextureIO {
    private fun floorPot(n: Int, maxSize: Int): Int {
        val clamped = n.coerceIn(16, maxSize)
        return Integer.highestOneBit(clamped).coerceIn(16, maxSize)
    }

    fun decodeBytes(bytes: ByteArray): Bitmap? {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
        var sample = 1
        while (bounds.outWidth / sample > 2048 || bounds.outHeight / sample > 2048) sample *= 2
        val opts = BitmapFactory.Options().apply { inSampleSize = sample }
        return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
    }

    /** Resizes to a power-of-two (required for GL_REPEAT on OpenGL ES 2.0) and stores in the material. */
    fun applyBitmap(mat: PbrMaterial, source: Bitmap, maxSize: Int = 1024) {
        val w = floorPot(source.width, maxSize)
        val h = floorPot(source.height, maxSize)
        val scaled = if (source.width == w && source.height == h) source else Bitmap.createScaledBitmap(source, w, h, true)
        val px = IntArray(w * h)
        scaled.getPixels(px, 0, w, 0, 0, w, h)
        for (i in px.indices) px[i] = px[i] or (0xFF shl 24)
        mat.imagePixels = px
        mat.imageWidth = w
        mat.imageHeight = h
        mat.textureType = ProceduralTextureType.IMAGE
        mat.markTextureDirty()
    }

    fun toBitmap(mat: PbrMaterial, proceduralSize: Int = 512): Bitmap = mat.generateTextureBitmap(proceduralSize)

    fun pngBytes(bmp: Bitmap): ByteArray {
        val out = ByteArrayOutputStream()
        bmp.compress(Bitmap.CompressFormat.PNG, 100, out)
        return out.toByteArray()
    }

    fun encodePngBase64(mat: PbrMaterial): String? {
        val px = mat.imagePixels ?: return null
        if (mat.imageWidth <= 0 || mat.imageHeight <= 0 || px.size < mat.imageWidth * mat.imageHeight) return null
        val bmp = Bitmap.createBitmap(mat.imageWidth, mat.imageHeight, Bitmap.Config.ARGB_8888)
        bmp.setPixels(px, 0, mat.imageWidth, 0, 0, mat.imageWidth, mat.imageHeight)
        return Base64.encodeToString(pngBytes(bmp), Base64.NO_WRAP)
    }

    fun decodePngBase64Into(mat: PbrMaterial, b64: String) {
        if (b64.isEmpty()) return
        try {
            val bytes = Base64.decode(b64, Base64.DEFAULT)
            val bmp = decodeBytes(bytes) ?: return
            val w = bmp.width
            val h = bmp.height
            val px = IntArray(w * h)
            bmp.getPixels(px, 0, w, 0, 0, w, h)
            mat.imagePixels = px
            mat.imageWidth = w
            mat.imageHeight = h
        } catch (_: Exception) {
        }
    }
}
