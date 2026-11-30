package com.blendx3d.studio
object NativeGeometry {
    val available = runCatching { System.loadLibrary("bxcore") }.isSuccess
    external fun normals(positions: FloatArray, indices: IntArray): FloatArray?
    /** material = [r,g,b,a, er,eg,eb, metallic, roughness, doubleSided, alphaMode(0/1/2), alphaCutoff]; textures are PNG bytes. */
    external fun buildGlb(positions: FloatArray, normals: FloatArray, uvs: FloatArray?, indices: IntArray, material: FloatArray,
                          base: ByteArray?, normal: ByteArray?, metalRough: ByteArray?, emissive: ByteArray?, occlusion: ByteArray?): ByteArray?
    /** Returns [27 SH floats] + RGB float cubemap mip chain (6 faces per level, base size down to 1), or null. */
    external fun buildIbl(hdr: ByteArray, baseSize: Int, samples: Int): FloatArray?
    /** Procedural sky/ground gradient environment: colors = [skyRGB, groundRGB]; same layout as buildIbl. */
    external fun buildDefaultIbl(baseSize: Int, samples: Int, colors: FloatArray): FloatArray?
}
