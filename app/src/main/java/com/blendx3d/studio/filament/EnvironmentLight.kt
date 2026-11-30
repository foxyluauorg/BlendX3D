package com.blendx3d.studio.filament

import com.blendx3d.studio.MemoryBudget
import com.blendx3d.studio.NativeGeometry
import com.google.android.filament.Engine
import com.google.android.filament.IndirectLight
import com.google.android.filament.Skybox
import com.google.android.filament.Texture
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** Image based lighting: GPU cubemap (GGX-prefiltered mips) + irradiance SH. Built from an HDR file or a procedural sky. */
internal class EnvironmentLight private constructor(
    private val engine: Engine, val cubemap: Texture, val light: IndirectLight, val skybox: Skybox, val isHdri: Boolean) {
    fun destroy() { engine.destroyIndirectLight(light); engine.destroySkybox(skybox); engine.destroyTexture(cubemap) }

    companion object {
        const val IBL_INTENSITY = 30000f // cd/m2, matches the default camera exposure used by FilamentPreview

        /** Worker-thread step: CPU prefiltering in native code. Returns null if the data is rejected. */
        fun prefilterHdr(hdr: ByteArray): FloatArray? = NativeGeometry.buildIbl(hdr, MemoryBudget.iblSize, MemoryBudget.iblSamples)
        fun prefilterSky(sky: FloatArray, ground: FloatArray): FloatArray? =
            NativeGeometry.buildDefaultIbl(MemoryBudget.iblSize, MemoryBudget.iblSamples, floatArrayOf(sky[0], sky[1], sky[2], ground[0], ground[1], ground[2]))

        /** Main-thread step (Filament calls must stay on the render thread). */
        fun create(engine: Engine, data: FloatArray, size: Int, isHdri: Boolean, intensity: Float): EnvironmentLight? {
            val levels = Integer.numberOfTrailingZeros(size) + 1
            var expected = 27L
            for (lv in 0 until levels) { val s = (size shr lv).toLong(); expected += 6L * s * s * 3 }
            if (data.size.toLong() != expected) return null
            val tex = Texture.Builder().width(size).height(size).levels(levels)
                .sampler(Texture.Sampler.SAMPLER_CUBEMAP).format(Texture.InternalFormat.R11F_G11F_B10F).build(engine)
            var off = 27
            for (lv in 0 until levels) {
                val s = size shr lv; val face = s * s * 3
                val bb = ByteBuffer.allocateDirect(6 * face * 4).order(ByteOrder.nativeOrder())
                bb.asFloatBuffer().put(data, off, 6 * face)
                bb.rewind()
                val offsets = IntArray(6) { it * face * 4 }
                tex.setImage(engine, lv, Texture.PixelBufferDescriptor(bb, Texture.Format.RGB, Texture.Type.FLOAT), offsets)
                off += 6 * face
            }
            val sh = data.copyOfRange(0, 27)
            val ibl = IndirectLight.Builder().reflections(tex).irradiance(3, sh).intensity(intensity).build(engine)
            val sky = Skybox.Builder().environment(tex).showSun(false).build(engine)
            return EnvironmentLight(engine, tex, ibl, sky, isHdri)
        }
    }
}
