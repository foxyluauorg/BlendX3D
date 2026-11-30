package com.blendx3d.studio.mesh

import com.blendx3d.studio.engine.Aabb
import com.blendx3d.studio.engine.Vec2
import com.blendx3d.studio.engine.Vec3
import kotlin.math.max
import kotlin.math.min

enum class EditSelectionMode {
    VERTEX, EDGE, FACE
}

data class RenderMeshBuffers(
    val positions: FloatArray,
    val normals: FloatArray,
    val uvs: FloatArray,
    val wireVertices: FloatArray,
    val triangleVertexCount: Int,
    val wireVertexCount: Int
)

class EditableMesh(
    val vertices: MutableList<Vec3> = mutableListOf(),
    val faces: MutableList<MutableList<Int>> = mutableListOf(),
    val uvs: MutableList<Vec2> = mutableListOf()
) {
    val selectedVertices: MutableSet<Int> = mutableSetOf()
    val selectedEdges: MutableSet<Long> = mutableSetOf()
    val selectedFaces: MutableSet<Int> = mutableSetOf()

    companion object {
        fun edgeKey(a: Int, b: Int): Long {
            val lo = min(a, b).toLong() and 0xFFFFFFFFL
            val hi = max(a, b).toLong() and 0xFFFFFFFFL
            return (lo shl 32) or hi
        }

        fun edgePair(key: Long): Pair<Int, Int> {
            val a = (key ushr 32).toInt()
            val b = (key and 0xFFFFFFFFL).toInt()
            return Pair(a, b)
        }
    }

    fun deepCopy(): EditableMesh {
        val copy = EditableMesh(
            vertices = vertices.map { it.copyVec() }.toMutableList(),
            faces = faces.map { it.toMutableList() }.toMutableList(),
            uvs = uvs.map { it.copyVec() }.toMutableList()
        )
        copy.selectedVertices.addAll(selectedVertices)
        copy.selectedEdges.addAll(selectedEdges)
        copy.selectedFaces.addAll(selectedFaces)
        return copy
    }

    fun ensureUvs() {
        while (uvs.size < vertices.size) {
            val v = vertices[uvs.size]
            uvs.add(Vec2((v.x * 0.5f + 0.5f), (v.y * 0.5f + 0.5f)))
        }
    }

    fun clearSelection() {
        selectedVertices.clear()
        selectedEdges.clear()
        selectedFaces.clear()
    }

    fun selectAll(mode: EditSelectionMode) {
        clearSelection()
        when (mode) {
            EditSelectionMode.VERTEX -> {
                for (i in vertices.indices) selectedVertices.add(i)
            }
            EditSelectionMode.EDGE -> {
                for (e in getEdges()) selectedEdges.add(edgeKey(e.first, e.second))
            }
            EditSelectionMode.FACE -> {
                for (i in faces.indices) selectedFaces.add(i)
            }
        }
    }

    fun getSelectedVertexIndices(mode: EditSelectionMode): Set<Int> {
        val out = mutableSetOf<Int>()
        when (mode) {
            EditSelectionMode.VERTEX -> {
                for (i in selectedVertices) {
                    if (i in vertices.indices) out.add(i)
                }
            }
            EditSelectionMode.EDGE -> {
                for (key in selectedEdges) {
                    val (a, b) = edgePair(key)
                    if (a in vertices.indices) out.add(a)
                    if (b in vertices.indices) out.add(b)
                }
            }
            EditSelectionMode.FACE -> {
                for (fi in selectedFaces) {
                    if (fi in faces.indices) {
                        for (vi in faces[fi]) {
                            if (vi in vertices.indices) out.add(vi)
                        }
                    }
                }
            }
        }
        return out
    }

    fun getEdges(): List<Pair<Int, Int>> {
        val seen = LinkedHashSet<Long>()
        val result = ArrayList<Pair<Int, Int>>()
        for (face in faces) {
            val n = face.size
            if (n < 2) continue
            for (i in 0 until n) {
                val a = face[i]
                val b = face[(i + 1) % n]
                if (a in vertices.indices && b in vertices.indices && a != b) {
                    val k = edgeKey(a, b)
                    if (seen.add(k)) {
                        result.add(Pair(min(a, b), max(a, b)))
                    }
                }
            }
        }
        return result
    }

    fun computeFaceNormal(faceIdx: Int): Vec3 {
        if (faceIdx !in faces.indices) return Vec3(0f, 1f, 0f)
        val f = faces[faceIdx]
        if (f.size < 3) return Vec3(0f, 1f, 0f)
        val v0 = vertices[f[0]]
        val v1 = vertices[f[1]]
        val v2 = vertices[f[2]]
        return (v1 - v0).cross(v2 - v0).normalized()
    }

    fun computeFaceCenter(faceIdx: Int): Vec3 {
        if (faceIdx !in faces.indices) return Vec3()
        val f = faces[faceIdx]
        if (f.isEmpty()) return Vec3()
        var sx = 0f
        var sy = 0f
        var sz = 0f
        for (vi in f) {
            val v = vertices[vi]
            sx += v.x
            sy += v.y
            sz += v.z
        }
        val inv = 1f / f.size.toFloat()
        return Vec3(sx * inv, sy * inv, sz * inv)
    }

    fun computeVertexNormals(): List<Vec3> {
        val acc = Array(vertices.size) { Vec3() }
        for (fi in faces.indices) {
            val n = computeFaceNormal(fi)
            for (vi in faces[fi]) {
                if (vi in acc.indices) {
                    acc[vi] = acc[vi] + n
                }
            }
        }
        return acc.map { it.normalized() }
    }

    fun computeAabb(): Aabb {
        if (vertices.isEmpty()) return Aabb(Vec3(-0.5f, -0.5f, -0.5f), Vec3(0.5f, 0.5f, 0.5f))
        var minX = Float.POSITIVE_INFINITY
        var minY = Float.POSITIVE_INFINITY
        var minZ = Float.POSITIVE_INFINITY
        var maxX = Float.NEGATIVE_INFINITY
        var maxY = Float.NEGATIVE_INFINITY
        var maxZ = Float.NEGATIVE_INFINITY
        for (v in vertices) {
            if (v.x < minX) minX = v.x
            if (v.y < minY) minY = v.y
            if (v.z < minZ) minZ = v.z
            if (v.x > maxX) maxX = v.x
            if (v.y > maxY) maxY = v.y
            if (v.z > maxZ) maxZ = v.z
        }
        return Aabb(Vec3(minX, minY, minZ), Vec3(maxX, maxY, maxZ))
    }

    fun triangulateIndices(): List<Triple<Int, Int, Int>> {
        val tris = ArrayList<Triple<Int, Int, Int>>()
        for (face in faces) {
            if (face.size < 3) continue
            val v0 = face[0]
            for (i in 1 until face.size - 1) {
                val v1 = face[i]
                val v2 = face[i + 1]
                if (v0 in vertices.indices && v1 in vertices.indices && v2 in vertices.indices) {
                    tris.add(Triple(v0, v1, v2))
                }
            }
        }
        return tris
    }

    fun buildRenderData(smoothShading: Boolean = false): RenderMeshBuffers {
        ensureUvs()
        val vNormals = if (smoothShading) computeVertexNormals() else emptyList()
        val posList = ArrayList<Float>()
        val normList = ArrayList<Float>()
        val uvList = ArrayList<Float>()

        for (fi in faces.indices) {
            val face = faces[fi]
            if (face.size < 3) continue
            val faceNormal = if (!smoothShading) computeFaceNormal(fi) else Vec3(0f, 1f, 0f)
            val i0 = face[0]
            for (k in 1 until face.size - 1) {
                val i1 = face[k]
                val i2 = face[k + 1]
                if (i0 !in vertices.indices || i1 !in vertices.indices || i2 !in vertices.indices) continue
                val idxs = intArrayOf(i0, i1, i2)
                for (vi in idxs) {
                    val p = vertices[vi]
                    val n = if (smoothShading) vNormals[vi] else faceNormal
                    val uv = uvs[vi]
                    posList.add(p.x); posList.add(p.y); posList.add(p.z)
                    normList.add(n.x); normList.add(n.y); normList.add(n.z)
                    uvList.add(uv.x); uvList.add(uv.y)
                }
            }
        }

        val wireList = ArrayList<Float>()
        for ((a, b) in getEdges()) {
            val va = vertices[a]
            val vb = vertices[b]
            wireList.add(va.x); wireList.add(va.y); wireList.add(va.z)
            wireList.add(vb.x); wireList.add(vb.y); wireList.add(vb.z)
        }

        return RenderMeshBuffers(
            positions = posList.toFloatArray(),
            normals = normList.toFloatArray(),
            uvs = uvList.toFloatArray(),
            wireVertices = wireList.toFloatArray(),
            triangleVertexCount = posList.size / 3,
            wireVertexCount = wireList.size / 3
        )
    }
}
