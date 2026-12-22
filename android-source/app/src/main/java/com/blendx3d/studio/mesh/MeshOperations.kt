package com.blendx3d.studio.mesh

import com.blendx3d.studio.engine.Vec2
import com.blendx3d.studio.engine.Vec3
import com.blendx3d.studio.nativecore.NativeGeometry
import kotlin.math.abs

object MeshOperations {

    fun extrudeSelectedFaces(mesh: EditableMesh, distance: Float = 0.5f): Boolean {
        mesh.ensureUvs()
        val targetFaces = if (mesh.selectedFaces.isNotEmpty()) {
            mesh.selectedFaces.filter { it in mesh.faces.indices }.toList()
        } else if (mesh.faces.isNotEmpty()) {
            listOf(0)
        } else {
            return false
        }

        val newSelectedFaces = mutableSetOf<Int>()
        for (fi in targetFaces) {
            val face = mesh.faces[fi]
            if (face.size < 3) continue
            val normal = mesh.computeFaceNormal(fi)
            val offset = normal * distance
            val oldIndices = face.toList()
            val newIndices = ArrayList<Int>(oldIndices.size)

            val edited = if (NativeGeometry.hasRust) {
                NativeGeometry.nativeEdit(0, NativeGeometry.pack(oldIndices.map { mesh.vertices[it] }),
                    null, null, floatArrayOf(distance))
            } else null
            for ((index, vi) in oldIndices.withIndex()) {
                val p = edited?.let { NativeGeometry.vector(it, index) } ?: (mesh.vertices[vi] + offset)
                val uv = mesh.uvs[vi].copyVec()
                val newIdx = mesh.vertices.size
                mesh.vertices.add(p)
                mesh.uvs.add(uv)
                newIndices.add(newIdx)
            }

            mesh.faces[fi] = newIndices.toMutableList()
            newSelectedFaces.add(fi)

            val n = oldIndices.size
            for (i in 0 until n) {
                val next = (i + 1) % n
                mesh.faces.add(mutableListOf(oldIndices[i], oldIndices[next], newIndices[next], newIndices[i]))
            }
        }
        mesh.selectedFaces.clear()
        mesh.selectedFaces.addAll(newSelectedFaces)
        return true
    }

    fun insetSelectedFaces(mesh: EditableMesh, factor: Float = 0.25f): Boolean {
        mesh.ensureUvs()
        val clamped = factor.coerceIn(0.05f, 0.85f)
        val targetFaces = if (mesh.selectedFaces.isNotEmpty()) {
            mesh.selectedFaces.filter { it in mesh.faces.indices }.toList()
        } else if (mesh.faces.isNotEmpty()) {
            listOf(0)
        } else {
            return false
        }

        val newSelectedFaces = mutableSetOf<Int>()
        for (fi in targetFaces) {
            val face = mesh.faces[fi]
            if (face.size < 3) continue
            val center = mesh.computeFaceCenter(fi)
            val oldIndices = face.toList()
            val innerIndices = ArrayList<Int>(oldIndices.size)

            val edited = if (NativeGeometry.hasRust) {
                NativeGeometry.nativeEdit(1, NativeGeometry.pack(oldIndices.map { mesh.vertices[it] }),
                    null, null, floatArrayOf(clamped))
            } else null
            for ((index, vi) in oldIndices.withIndex()) {
                val p = edited?.let { NativeGeometry.vector(it, index) } ?: (mesh.vertices[vi].lerp(center, clamped))
                val uv = mesh.uvs[vi].copyVec()
                val newIdx = mesh.vertices.size
                mesh.vertices.add(p)
                mesh.uvs.add(uv)
                innerIndices.add(newIdx)
            }

            mesh.faces[fi] = innerIndices.toMutableList()
            newSelectedFaces.add(fi)

            val n = oldIndices.size
            for (i in 0 until n) {
                val next = (i + 1) % n
                mesh.faces.add(mutableListOf(oldIndices[i], oldIndices[next], innerIndices[next], innerIndices[i]))
            }
        }
        mesh.selectedFaces.clear()
        mesh.selectedFaces.addAll(newSelectedFaces)
        return true
    }

    fun bevelMesh(mesh: EditableMesh, width: Float = 0.15f): Boolean {
        if (mesh.faces.isEmpty() || mesh.vertices.isEmpty()) return false
        mesh.ensureUvs()
        val factor = width.coerceIn(0.03f, 0.45f)

        val oldVerts = mesh.vertices.map { it.copyVec() }
        val oldUvs = mesh.uvs.map { it.copyVec() }
        val oldFaces = mesh.faces.map { it.toList() }

        val newVerts = mutableListOf<Vec3>()
        val newUvs = mutableListOf<Vec2>()
        val newFaces = mutableListOf<MutableList<Int>>()

        val faceCornerMap = HashMap<Long, Int>()
        val edgeToFaceCorners = HashMap<Long, MutableList<Pair<Int, Int>>>()
        val vertToFaceCorners = HashMap<Int, MutableList<Int>>()

        for (fi in oldFaces.indices) {
            val face = oldFaces[fi]
            if (face.size < 3) continue
            var cx = 0f; var cy = 0f; var cz = 0f
            for (vi in face) {
                val v = oldVerts[vi]
                cx += v.x; cy += v.y; cz += v.z
            }
            val inv = 1f / face.size.toFloat()
            val center = Vec3(cx * inv, cy * inv, cz * inv)

            val shrunkenFace = mutableListOf<Int>()
            for (vi in face) {
                val newPos = oldVerts[vi].lerp(center, factor)
                val idx = newVerts.size
                newVerts.add(newPos)
                newUvs.add(oldUvs[vi].copyVec())
                shrunkenFace.add(idx)
                val key = (fi.toLong() shl 32) or (vi.toLong() and 0xFFFFFFFFL)
                faceCornerMap[key] = idx
                vertToFaceCorners.getOrPut(vi) { mutableListOf() }.add(idx)
            }
            newFaces.add(shrunkenFace)

            val n = face.size
            for (i in 0 until n) {
                val a = face[i]
                val b = face[(i + 1) % n]
                val ek = EditableMesh.edgeKey(a, b)
                val ca = shrunkenFace[i]
                val cb = shrunkenFace[(i + 1) % n]
                edgeToFaceCorners.getOrPut(ek) { mutableListOf() }.add(Pair(ca, cb))
            }
        }

        for ((_, list) in edgeToFaceCorners) {
            if (list.size == 2) {
                val (a1, b1) = list[0]
                val (a2, b2) = list[1]
                newFaces.add(mutableListOf(a1, b2, a2, b1))
            }
        }

        for ((vi, corners) in vertToFaceCorners) {
            if (corners.size >= 3) {
                val ref = oldVerts[vi]
                var avg = Vec3()
                for (c in corners) avg = avg + newVerts[c]
                avg = avg / corners.size.toFloat()
                val normal = (ref - avg).normalized()
                val basisU = if (abs(normal.x) < 0.9f) normal.cross(Vec3(1f, 0f, 0f)).normalized()
                else normal.cross(Vec3(0f, 1f, 0f)).normalized()
                val basisV = normal.cross(basisU).normalized()

                val sorted = corners.sortedBy { c ->
                    val d = newVerts[c] - avg
                    kotlin.math.atan2(d.dot(basisV).toDouble(), d.dot(basisU).toDouble())
                }
                newFaces.add(sorted.toMutableList())
            }
        }

        mesh.vertices.clear()
        mesh.vertices.addAll(newVerts)
        mesh.uvs.clear()
        mesh.uvs.addAll(newUvs)
        mesh.faces.clear()
        mesh.faces.addAll(newFaces)
        mesh.clearSelection()
        return true
    }

    fun loopCut(mesh: EditableMesh, axis: Int = 0, positionRatio: Float = 0.5f): Boolean {
        if (mesh.vertices.isEmpty() || mesh.faces.isEmpty()) return false
        mesh.ensureUvs()
        val aabb = mesh.computeAabb()
        val cutValue = when (axis) {
            0 -> aabb.min.x + (aabb.max.x - aabb.min.x) * positionRatio.coerceIn(0.05f, 0.95f)
            1 -> aabb.min.y + (aabb.max.y - aabb.min.y) * positionRatio.coerceIn(0.05f, 0.95f)
            else -> aabb.min.z + (aabb.max.z - aabb.min.z) * positionRatio.coerceIn(0.05f, 0.95f)
        }

        fun coord(v: Vec3): Float = when (axis) {
            0 -> v.x
            1 -> v.y
            else -> v.z
        }

        val edgeMidpoint = HashMap<Long, Int>()
        val newFaces = mutableListOf<MutableList<Int>>()
        var cutsMade = 0

        for (face in mesh.faces) {
            if (face.size < 3) continue
            val sideA = mutableListOf<Int>()
            val sideB = mutableListOf<Int>()
            var crossed = false

            val n = face.size
            for (i in 0 until n) {
                val vi = face[i]
                val vj = face[(i + 1) % n]
                val va = mesh.vertices[vi]
                val vb = mesh.vertices[vj]
                val da = coord(va) - cutValue
                val db = coord(vb) - cutValue

                if (da <= 0f) sideA.add(vi) else sideB.add(vi)

                if ((da < 0f && db > 0f) || (da > 0f && db < 0f)) {
                    crossed = true
                    val ek = EditableMesh.edgeKey(vi, vj)
                    val midIdx = edgeMidpoint.getOrPut(ek) {
                        val t = abs(da) / (abs(da) + abs(db))
                        val pos = va.lerp(vb, t)
                        val uvA = mesh.uvs[vi]
                        val uvB = mesh.uvs[vj]
                        val uv = Vec2(uvA.x + (uvB.x - uvA.x) * t, uvA.y + (uvB.y - uvA.y) * t)
                        val idx = mesh.vertices.size
                        mesh.vertices.add(pos)
                        mesh.uvs.add(uv)
                        idx
                    }
                    sideA.add(midIdx)
                    sideB.add(midIdx)
                }
            }

            if (crossed && sideA.size >= 3 && sideB.size >= 3) {
                newFaces.add(sideA)
                newFaces.add(sideB)
                cutsMade++
            } else {
                newFaces.add(face)
            }
        }

        if (cutsMade > 0) {
            mesh.faces.clear()
            mesh.faces.addAll(newFaces)
            mesh.selectedVertices.clear()
            mesh.selectedVertices.addAll(edgeMidpoint.values)
            return true
        }
        return false
    }

    fun deleteSelectedFaces(mesh: EditableMesh): Boolean {
        if (mesh.selectedFaces.isEmpty()) return false
        val toRemove = mesh.selectedFaces.toSet()
        val kept = mesh.faces.filterIndexed { index, _ -> index !in toRemove }.toMutableList()
        if (kept.isEmpty()) return false
        mesh.faces.clear()
        mesh.faces.addAll(kept)
        mesh.clearSelection()
        return true
    }

    fun flipNormals(mesh: EditableMesh) {
        for (face in mesh.faces) {
            face.reverse()
        }
    }
}
