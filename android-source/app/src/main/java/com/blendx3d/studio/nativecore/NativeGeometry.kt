package com.blendx3d.studio.nativecore

import com.blendx3d.studio.mesh.EditableMesh
import com.blendx3d.studio.engine.Vec3

/** Kotlin face of the hybrid Rust/C++ geometry core (libbxcore.so). All methods are thread-safe. */
object NativeGeometry {
    @JvmField
    val available: Boolean = try { System.loadLibrary("bxcore"); true } catch (_: UnsatisfiedLinkError) { false }

    @JvmStatic external fun nativeBuildGlbTriangles(
        id: Long, revision: Long, positions: FloatArray, indices: IntArray?, crease: Float, weldEps: Float,
        material: FloatArray, optimize: Boolean
    ): ByteArray?

    @JvmStatic external fun nativeBuildGlbPoly(
        id: Long, revision: Long, positions: FloatArray, faceStart: IntArray, faceIdx: IntArray, crease: Float,
        material: FloatArray, optimize: Boolean
    ): ByteArray?

    @JvmStatic external fun nativeAnalyze(positions: FloatArray, faceStart: IntArray, faceIdx: IntArray): IntArray?
    @JvmStatic external fun nativeAnalyzeTriangles(positions: FloatArray, indices: IntArray?, weldEps: Float): IntArray?
    @JvmStatic external fun nativeCull(viewProj: FloatArray, aabbs: FloatArray): ByteArray?
    @JvmStatic external fun nativePick(origin: FloatArray, dir: FloatArray, positions: FloatArray, indices: IntArray): FloatArray?
    @JvmStatic external fun nativeCacheErase(id: Long)
    @JvmStatic external fun nativeCacheTrim(bytes: Long)
    @JvmStatic external fun nativeCacheStats(): LongArray
    @JvmStatic external fun nativeLastError(): String
    @JvmStatic external fun nativeHasMeshopt(): Boolean
    @JvmStatic external fun nativeHasRust(): Boolean

    @JvmStatic external fun nativeEdit(op: Int, input: FloatArray, normals: FloatArray?,
        edges: IntArray?, args: FloatArray): FloatArray?

    fun pack(points: List<Vec3>): FloatArray {
        val data = FloatArray(3 * points.size)
        points.forEachIndexed { i, v ->
            data[i*3] = v.x
            data[i*3+1] = v.y
            data[i*3+2] = v.z
        }
        return data
    }

    fun vector(data: FloatArray, i: Int) = Vec3(data[i*3], data[i*3+1], data[i*3+2])

    val hasRust: Boolean get() = available && nativeHasRust()

    val hasMeshopt: Boolean get() = available && nativeHasMeshopt()
    val lastError: String get() = if (available) nativeLastError() else "native library not loaded"

    /** Material = [r,g,b,a,metallic,roughness]. Quads/triangles/N-gons all supported. */
    fun buildGlb(id: Long, revision: Long, mesh: EditableMesh, crease: Float, material: FloatArray): ByteArray? {
        if (!available) return null
        val pos = FloatArray(mesh.vertices.size * 3)
        mesh.vertices.forEachIndexed { i, v -> pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z }
        val fs = IntArray(mesh.faces.size + 1)
        var total = 0
        mesh.faces.forEachIndexed { i, f -> fs[i] = total; total += f.size }
        fs[mesh.faces.size] = total
        val fi = IntArray(total)
        var k = 0
        mesh.faces.forEach { f -> f.forEach { fi[k++] = it } }
        return nativeBuildGlbPoly(id, revision, pos, fs, fi, crease, material, true)
    }

    data class Topology(
        val vertices: Int, val edges: Int, val faces: Int, val triangles: Int, val quads: Int, val ngons: Int,
        val boundaryEdges: Int, val nonManifoldEdges: Int, val components: Int, val euler: Int, val closed: Boolean, val manifold: Boolean
    )

    fun analyze(mesh: EditableMesh): Topology? {
        if (!available) return null
        val pos = FloatArray(mesh.vertices.size * 3)
        mesh.vertices.forEachIndexed { i, v -> pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z }
        val fs = IntArray(mesh.faces.size + 1)
        var total = 0
        mesh.faces.forEachIndexed { i, f -> fs[i] = total; total += f.size }
        fs[mesh.faces.size] = total
        val fi = IntArray(total)
        var k = 0
        mesh.faces.forEach { f -> f.forEach { fi[k++] = it } }
        val r = nativeAnalyze(pos, fs, fi) ?: return null
        return Topology(r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8], r[9], r[10] == 1, r[11] == 1)
    }
}
