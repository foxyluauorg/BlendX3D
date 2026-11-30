package com.blendx3d.studio.mesh

import com.blendx3d.studio.engine.Vec2
import com.blendx3d.studio.engine.Vec3
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

enum class ModifierType(val displayName: String) {
    MIRROR("Mirror"),
    ARRAY("Array"),
    SUBDIVISION("Subdivision"),
    BEVEL("Bevel")
}

data class MeshModifier(
    val id: String,
    val type: ModifierType,
    var enabled: Boolean = true,
    var mirrorX: Boolean = true,
    var mirrorY: Boolean = false,
    var mirrorZ: Boolean = false,
    var arrayCount: Int = 3,
    var arrayOffsetX: Float = 2.4f,
    var arrayOffsetY: Float = 0f,
    var arrayOffsetZ: Float = 0f,
    var arrayRotateY: Float = 0f,
    var subdivLevels: Int = 1,
    var bevelWidth: Float = 0.14f
) {
    fun deepCopy(): MeshModifier = copy()
}

object ModifierStack {

    fun evaluate(base: EditableMesh, modifiers: List<MeshModifier>): EditableMesh {
        var current = base.deepCopy()
        for (mod in modifiers) {
            if (!mod.enabled) continue
            current = when (mod.type) {
                ModifierType.MIRROR -> applyMirror(current, mod.mirrorX, mod.mirrorY, mod.mirrorZ)
                ModifierType.ARRAY -> applyArray(
                    current,
                    mod.arrayCount.coerceIn(1, 16),
                    Vec3(mod.arrayOffsetX, mod.arrayOffsetY, mod.arrayOffsetZ),
                    mod.arrayRotateY
                )
                ModifierType.SUBDIVISION -> applySubdivision(current, mod.subdivLevels.coerceIn(1, 3))
                ModifierType.BEVEL -> {
                    val copy = current.deepCopy()
                    MeshOperations.bevelMesh(copy, mod.bevelWidth)
                    copy
                }
            }
        }
        return current
    }

    private fun applyMirror(mesh: EditableMesh, mx: Boolean, my: Boolean, mz: Boolean): EditableMesh {
        var result = mesh.deepCopy()
        if (mx) result = mirrorAxis(result, 0)
        if (my) result = mirrorAxis(result, 1)
        if (mz) result = mirrorAxis(result, 2)
        return result
    }

    private fun mirrorAxis(mesh: EditableMesh, axis: Int): EditableMesh {
        mesh.ensureUvs()
        val out = mesh.deepCopy()
        val offset = out.vertices.size
        for (i in 0 until offset) {
            val v = out.vertices[i]
            val mirrored = when (axis) {
                0 -> Vec3(-v.x, v.y, v.z)
                1 -> Vec3(v.x, -v.y, v.z)
                else -> Vec3(v.x, v.y, -v.z)
            }
            out.vertices.add(mirrored)
            out.uvs.add(out.uvs[i].copyVec())
        }
        val origFaces = out.faces.size
        for (fi in 0 until origFaces) {
            val f = out.faces[fi]
            val mirroredFace = f.map { it + offset }.reversed().toMutableList()
            out.faces.add(mirroredFace)
        }
        return out
    }

    private fun applyArray(mesh: EditableMesh, count: Int, stepOffset: Vec3, rotateYDeg: Float): EditableMesh {
        mesh.ensureUvs()
        if (count <= 1) return mesh.deepCopy()
        val out = EditableMesh()
        val baseVerts = mesh.vertices
        val baseUvs = mesh.uvs
        val baseFaces = mesh.faces

        for (i in 0 until count) {
            val vOffset = out.vertices.size
            val angle = (rotateYDeg * i * PI / 180.0).toFloat()
            val c = cos(angle)
            val s = sin(angle)
            val tx = stepOffset.x * i
            val ty = stepOffset.y * i
            val tz = stepOffset.z * i

            for (vi in baseVerts.indices) {
                val v = baseVerts[vi]
                val rx = v.x * c - v.z * s
                val rz = v.x * s + v.z * c
                out.vertices.add(Vec3(rx + tx, v.y + ty, rz + tz))
                out.uvs.add(baseUvs[vi].copyVec())
            }
            for (f in baseFaces) {
                out.faces.add(f.map { it + vOffset }.toMutableList())
            }
        }
        return out
    }

    private fun applySubdivision(mesh: EditableMesh, levels: Int): EditableMesh {
        var current = mesh.deepCopy()
        for (step in 0 until levels) {
            if (current.faces.size > 4000) break
            current = catmullClarkStep(current)
        }
        return current
    }

    private fun catmullClarkStep(mesh: EditableMesh): EditableMesh {
        mesh.ensureUvs()
        val numVerts = mesh.vertices.size
        val numFaces = mesh.faces.size
        if (numVerts == 0 || numFaces == 0) return mesh.deepCopy()

        val facePoints = Array(numFaces) { fi -> mesh.computeFaceCenter(fi) }
        val faceUvPoints = Array(numFaces) { fi ->
            val f = mesh.faces[fi]
            var u = 0f; var v = 0f
            for (vi in f) { u += mesh.uvs[vi].x; v += mesh.uvs[vi].y }
            val inv = if (f.isNotEmpty()) 1f / f.size else 1f
            Vec2(u * inv, v * inv)
        }

        val edgeFaces = HashMap<Long, MutableList<Int>>()
        val vertFaces = Array(numVerts) { mutableListOf<Int>() }
        val vertEdges = Array(numVerts) { mutableSetOf<Long>() }

        for (fi in 0 until numFaces) {
            val face = mesh.faces[fi]
            val n = face.size
            for (i in 0 until n) {
                val a = face[i]
                val b = face[(i + 1) % n]
                val ek = EditableMesh.edgeKey(a, b)
                edgeFaces.getOrPut(ek) { mutableListOf() }.add(fi)
                vertFaces[a].add(fi)
                vertEdges[a].add(ek)
                vertEdges[b].add(ek)
            }
        }

        val newVerts = mutableListOf<Vec3>()
        val newUvs = mutableListOf<Vec2>()

        for (vi in 0 until numVerts) {
            val p = mesh.vertices[vi]
            val adjFaces = vertFaces[vi]
            val adjEdges = vertEdges[vi]
            val n = adjFaces.size
            if (n < 3 || adjEdges.size != n) {
                var sum = p * 2f
                var count = 2f
                for (ek in adjEdges) {
                    val (a, b) = EditableMesh.edgePair(ek)
                    val other = if (a == vi) b else a
                    sum = sum + (p + mesh.vertices[other]) * 0.5f
                    count += 1f
                }
                newVerts.add(sum / count)
            } else {
                var fAvg = Vec3()
                for (fi in adjFaces) fAvg = fAvg + facePoints[fi]
                fAvg = fAvg / n.toFloat()

                var rAvg = Vec3()
                for (ek in adjEdges) {
                    val (a, b) = EditableMesh.edgePair(ek)
                    rAvg = rAvg + (mesh.vertices[a] + mesh.vertices[b]) * 0.5f
                }
                rAvg = rAvg / adjEdges.size.toFloat()

                val updated = (fAvg + rAvg * 2f + p * (n - 3).toFloat()) / n.toFloat()
                newVerts.add(updated)
            }
            newUvs.add(mesh.uvs[vi].copyVec())
        }

        val facePointIndices = IntArray(numFaces)
        for (fi in 0 until numFaces) {
            facePointIndices[fi] = newVerts.size
            newVerts.add(facePoints[fi])
            newUvs.add(faceUvPoints[fi])
        }

        val edgePointIndices = HashMap<Long, Int>()
        for ((ek, adjF) in edgeFaces) {
            val (a, b) = EditableMesh.edgePair(ek)
            val va = mesh.vertices[a]
            val vb = mesh.vertices[b]
            val ep = if (adjF.size == 2) {
                (va + vb + facePoints[adjF[0]] + facePoints[adjF[1]]) * 0.25f
            } else {
                (va + vb) * 0.5f
            }
            val uv = Vec2((mesh.uvs[a].x + mesh.uvs[b].x) * 0.5f, (mesh.uvs[a].y + mesh.uvs[b].y) * 0.5f)
            edgePointIndices[ek] = newVerts.size
            newVerts.add(ep)
            newUvs.add(uv)
        }

        val newFaces = mutableListOf<MutableList<Int>>()
        for (fi in 0 until numFaces) {
            val face = mesh.faces[fi]
            val n = face.size
            val fpIdx = facePointIndices[fi]
            for (i in 0 until n) {
                val curr = face[i]
                val next = face[(i + 1) % n]
                val prev = face[(i - 1 + n) % n]
                val epNext = edgePointIndices[EditableMesh.edgeKey(curr, next)] ?: continue
                val epPrev = edgePointIndices[EditableMesh.edgeKey(prev, curr)] ?: continue
                newFaces.add(mutableListOf(curr, epNext, fpIdx, epPrev))
            }
        }

        return EditableMesh(newVerts, newFaces, newUvs)
    }
}
