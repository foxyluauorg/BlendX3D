package com.blendx3d.studio.material

import android.graphics.Bitmap
import android.graphics.Color
import com.blendx3d.studio.engine.Vec3
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.sin

enum class ProceduralTextureType(val displayName: String) {
    NONE("Solid Color"),
    CHECKER("Checker"),
    NOISE("Perlin Noise"),
    BRICK("Brick"),
    GRADIENT("Gradient"),
    WOOD("Wood Grain"),
    STRIPES("Stripes"),
    IMAGE("Image Texture")
}

data class PbrMaterial(
    var name: String = "Material",
    var baseColor: Vec3 = Vec3(0.76f, 0.79f, 0.85f),
    var secondaryColor: Vec3 = Vec3(0.24f, 0.27f, 0.34f),
    var metallic: Float = 0.08f,
    var roughness: Float = 0.45f,
    var emissionColor: Vec3 = Vec3(0f, 0f, 0f),
    var emissionStrength: Float = 0f,
    var alpha: Float = 1f,
    var textureType: ProceduralTextureType = ProceduralTextureType.NONE,
    var textureScale: Float = 4f,
    var smoothShading: Boolean = false,
    var nodeGraph: MaterialNodeGraph = MaterialNodeGraph.createDefault(),
    var textureVersion: Int = 1,
    var imagePixels: IntArray? = null,
    var imageWidth: Int = 0,
    var imageHeight: Int = 0
) {
    fun deepCopy(): PbrMaterial = PbrMaterial(
        name = name,
        baseColor = baseColor.copyVec(),
        secondaryColor = secondaryColor.copyVec(),
        metallic = metallic,
        roughness = roughness,
        emissionColor = emissionColor.copyVec(),
        emissionStrength = emissionStrength,
        alpha = alpha,
        textureType = textureType,
        textureScale = textureScale,
        smoothShading = smoothShading,
        nodeGraph = nodeGraph.deepCopy(),
        textureVersion = textureVersion,
        imagePixels = imagePixels,
        imageWidth = imageWidth,
        imageHeight = imageHeight
    )

    fun markTextureDirty() {
        textureVersion++
    }

    fun sampleAlbedo(u: Float, v: Float): Vec3 {
        val sc = textureScale.coerceAtLeast(0.5f)
        val su = u * sc
        val sv = v * sc
        return when (textureType) {
            ProceduralTextureType.NONE -> baseColor
            ProceduralTextureType.CHECKER -> {
                val cx = floor(su).toInt()
                val cy = floor(sv).toInt()
                if (((cx + cy) and 1) == 0) baseColor else secondaryColor
            }
            ProceduralTextureType.NOISE -> {
                val n = valueNoise(su * 2.2f, sv * 2.2f) * 0.65f + valueNoise(su * 5.5f, sv * 5.5f) * 0.35f
                secondaryColor.lerp(baseColor, n.coerceIn(0f, 1f))
            }
            ProceduralTextureType.BRICK -> {
                val row = floor(sv).toInt()
                val offset = if ((row and 1) == 0) 0f else 0.5f
                val fx = (su + offset) - floor(su + offset)
                val fy = sv - floor(sv)
                val isMortar = fx < 0.06f || fy < 0.09f
                if (isMortar) secondaryColor else baseColor
            }
            ProceduralTextureType.GRADIENT -> {
                val t = (v).coerceIn(0f, 1f)
                secondaryColor.lerp(baseColor, t)
            }
            ProceduralTextureType.WOOD -> {
                val ring = sin((su * 3.1f + valueNoise(su, sv) * 2.2f) * 3.14159f) * 0.5f + 0.5f
                secondaryColor.lerp(baseColor, ring.coerceIn(0f, 1f))
            }
            ProceduralTextureType.STRIPES -> {
                val band = sin(su * 3.14159f) * 0.5f + 0.5f
                if (band > 0.5f) baseColor else secondaryColor
            }
            ProceduralTextureType.IMAGE -> sampleImage(u * (sc / 4f), v * (sc / 4f))
        }
    }

    private fun sampleImage(u: Float, v: Float): Vec3 {
        val px = imagePixels
        if (px == null || imageWidth <= 0 || imageHeight <= 0 || px.size < imageWidth * imageHeight) return baseColor
        val fu = u - floor(u)
        val fv = v - floor(v)
        val x = (fu * imageWidth).toInt().coerceIn(0, imageWidth - 1)
        val y = (fv * imageHeight).toInt().coerceIn(0, imageHeight - 1)
        val c = px[y * imageWidth + x]
        return Vec3(Color.red(c) / 255f, Color.green(c) / 255f, Color.blue(c) / 255f)
    }

    fun generateTextureBitmap(size: Int = 128): Bitmap {
        val px = imagePixels
        if (textureType == ProceduralTextureType.IMAGE && px != null && imageWidth > 0 && imageHeight > 0 && px.size >= imageWidth * imageHeight) {
            val img = Bitmap.createBitmap(imageWidth, imageHeight, Bitmap.Config.ARGB_8888)
            img.setPixels(px, 0, imageWidth, 0, 0, imageWidth, imageHeight)
            return img
        }
        val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
        val pixels = IntArray(size * size)
        val inv = 1f / size.toFloat()
        for (y in 0 until size) {
            val v = y * inv
            val rowOffset = y * size
            for (x in 0 until size) {
                val u = x * inv
                val c = sampleAlbedo(u, v)
                val r = (c.x.coerceIn(0f, 1f) * 255f).toInt()
                val g = (c.y.coerceIn(0f, 1f) * 255f).toInt()
                val b = (c.z.coerceIn(0f, 1f) * 255f).toInt()
                pixels[rowOffset + x] = Color.argb(255, r, g, b)
            }
        }
        bmp.setPixels(pixels, 0, size, 0, 0, size, size)
        return bmp
    }

    companion object {
        private fun hash2(x: Int, y: Int): Float {
            var n = x * 374761393 + y * 668265263
            n = (n xor (n shr 13)) * 1274126177
            n = n xor (n shr 16)
            return ((n and 0x7FFFFFFF).toFloat() / 0x7FFFFFFF.toFloat())
        }

        private fun valueNoise(x: Float, y: Float): Float {
            val xi = floor(x).toInt()
            val yi = floor(y).toInt()
            val xf = x - xi
            val yf = y - yi
            val u = xf * xf * (3f - 2f * xf)
            val v = yf * yf * (3f - 2f * yf)
            val a = hash2(xi, yi)
            val b = hash2(xi + 1, yi)
            val c = hash2(xi, yi + 1)
            val d = hash2(xi + 1, yi + 1)
            val ab = a + (b - a) * u
            val cd = c + (d - c) * u
            return ab + (cd - ab) * v
        }

        fun presetClay(): PbrMaterial = PbrMaterial(
            name = "Clay",
            baseColor = Vec3(0.76f, 0.79f, 0.85f),
            metallic = 0.05f,
            roughness = 0.55f
        )

        fun presetGold(): PbrMaterial = PbrMaterial(
            name = "Polished Gold",
            baseColor = Vec3(0.96f, 0.77f, 0.28f),
            metallic = 0.95f,
            roughness = 0.18f
        )

        fun presetChrome(): PbrMaterial = PbrMaterial(
            name = "Chrome Metal",
            baseColor = Vec3(0.88f, 0.90f, 0.93f),
            metallic = 1.0f,
            roughness = 0.12f
        )

        fun presetNeon(): PbrMaterial = PbrMaterial(
            name = "Emissive Orange",
            baseColor = Vec3(0.98f, 0.45f, 0.12f),
            metallic = 0.1f,
            roughness = 0.3f,
            emissionColor = Vec3(1.0f, 0.48f, 0.14f),
            emissionStrength = 1.5f
        )

        fun presetChecker(): PbrMaterial = PbrMaterial(
            name = "Studio Checker",
            baseColor = Vec3(0.92f, 0.92f, 0.94f),
            secondaryColor = Vec3(0.18f, 0.20f, 0.24f),
            metallic = 0.05f,
            roughness = 0.4f,
            textureType = ProceduralTextureType.CHECKER,
            textureScale = 6f
        )

        fun presetBrick(): PbrMaterial = PbrMaterial(
            name = "Red Brick",
            baseColor = Vec3(0.68f, 0.26f, 0.20f),
            secondaryColor = Vec3(0.76f, 0.74f, 0.70f),
            metallic = 0.0f,
            roughness = 0.82f,
            textureType = ProceduralTextureType.BRICK,
            textureScale = 5f
        )

        fun presetWood(): PbrMaterial = PbrMaterial(
            name = "Warm Wood",
            baseColor = Vec3(0.62f, 0.40f, 0.22f),
            secondaryColor = Vec3(0.32f, 0.18f, 0.09f),
            metallic = 0.0f,
            roughness = 0.58f,
            textureType = ProceduralTextureType.WOOD,
            textureScale = 4f
        )
    }
}
