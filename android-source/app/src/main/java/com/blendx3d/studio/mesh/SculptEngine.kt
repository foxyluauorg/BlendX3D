package com.blendx3d.studio.mesh

import com.blendx3d.studio.engine.Vec3
import com.blendx3d.studio.nativecore.NativeGeometry

enum class SculptBrushType(val displayName: String) {
    DRAW("Draw"),
    GRAB("Grab"),
    INFLATE("Inflate"),
    SMOOTH("Smooth"),
    CREASE("Crease")
}

data class SculptSettings(
    var brushType: SculptBrushType = SculptBrushType.DRAW,
    var radius: Float = 0.65f,
    var strength: Float = 0.22f,
    var symmetryX: Boolean = false,
    var invert: Boolean = false
)

object SculptEngine {

    fun applyStroke(
        mesh: EditableMesh,
        localHitPoint: Vec3,
        localDelta: Vec3,
        settings: SculptSettings
    ): Boolean {
        if (mesh.vertices.isEmpty()) return false
        val normals = mesh.computeVertexNormals()
        val neighbors = if (settings.brushType == SculptBrushType.SMOOTH) buildNeighbors(mesh) else null
        val appliedPrimary = applyAtPoint(mesh, normals, neighbors, localHitPoint, localDelta, settings)
        val appliedSym = if (settings.symmetryX) {
            val symPoint = Vec3(-localHitPoint.x, localHitPoint.y, localHitPoint.z)
            val symDelta = Vec3(-localDelta.x, localDelta.y, localDelta.z)
            applyAtPoint(mesh, normals, neighbors, symPoint, symDelta, settings)
        } else {
            false
        }
        return appliedPrimary || appliedSym
    }

    private fun applyAtPoint(
        mesh: EditableMesh,
        normals: List<Vec3>,
        neighbors: Array<MutableSet<Int>>?,
        center: Vec3,
        delta: Vec3,
        settings: SculptSettings
    ): Boolean {
        if (NativeGeometry.hasRust) {
            val operation = when (settings.brushType) {
                SculptBrushType.DRAW -> 10
                SculptBrushType.GRAB -> 11
                SculptBrushType.INFLATE -> 12
                SculptBrushType.SMOOTH -> 13
                SculptBrushType.CREASE -> 14
            }
            val edges = neighbors?.let { adj ->
                val pairs = ArrayList<Int>()
                adj.forEachIndexed { i, ring ->
                    for (j in ring) if (i < j) {
                        pairs.add(i)
                        pairs.add(j)
                    }
                }
                pairs.toIntArray()
            }
            val args = floatArrayOf(center.x, center.y, center.z, delta.x, delta.y, delta.z,
                settings.radius, settings.strength, if (settings.invert) 1f else 0f)
            val before = NativeGeometry.pack(mesh.vertices)
            val after = NativeGeometry.nativeEdit(operation, before, NativeGeometry.pack(normals), edges, args)
            if (after != null) {
                if (before.contentEquals(after)) return false
                for (i in mesh.vertices.indices) mesh.vertices[i] = NativeGeometry.vector(after, i)
                return true
            }
        }
        val r = settings.radius.coerceAtLeast(0.05f)
        val sign = if (settings.invert) -1f else 1f
        val str = settings.strength.coerceIn(0.01f, 1.5f)
        var changed = false

        var areaNormal = Vec3(0f, 1f, 0f)
        if (settings.brushType == SculptBrushType.DRAW) {
            var acc = Vec3()
            for (k in mesh.vertices.indices) {
                if (mesh.vertices[k].distanceTo(center) < r) acc = acc + normals[k]
            }
            areaNormal = acc.normalized()
        }

        val snapshot = if (settings.brushType == SculptBrushType.SMOOTH) {
            mesh.vertices.map { it.copyVec() }
        } else {
            emptyList()
        }

        for (i in mesh.vertices.indices) {
            val v = mesh.vertices[i]
            val dist = v.distanceTo(center)
            if (dist >= r) continue
            val u = dist / r
            val falloff = (1f - u * u) * (1f - u * u)
            if (falloff <= 1e-4f) continue

            when (settings.brushType) {
                SculptBrushType.DRAW -> {
                    mesh.vertices[i] = v + areaNormal * (falloff * str * 0.18f * sign)
                    changed = true
                }
                SculptBrushType.GRAB -> {
                    mesh.vertices[i] = v + delta * (falloff * (0.6f + str))
                    changed = true
                }
                SculptBrushType.INFLATE -> {
                    val n = normals[i]
                    mesh.vertices[i] = v + n * (falloff * str * 0.25f * sign)
                    changed = true
                }
                SculptBrushType.SMOOTH -> {
                    val adj = neighbors?.getOrNull(i)
                    if (adj != null && adj.isNotEmpty()) {
                        var avg = Vec3()
                        for (ni in adj) avg = avg + snapshot[ni]
                        avg = avg / adj.size.toFloat()
                        mesh.vertices[i] = v.lerp(avg, (falloff * str).coerceIn(0f, 0.8f))
                        changed = true
                    }
                }
                SculptBrushType.CREASE -> {
                    val toCenter = (center - v)
                    val n = normals[i]
                    val pinch = toCenter * (falloff * str * 0.18f)
                    val push = n * (-falloff * str * 0.16f * sign)
                    mesh.vertices[i] = v + pinch + push
                    changed = true
                }
            }
        }
        return changed
    }

    private fun buildNeighbors(mesh: EditableMesh): Array<MutableSet<Int>> {
        val adj = Array(mesh.vertices.size) { mutableSetOf<Int>() }
        for (face in mesh.faces) {
            val n = face.size
            for (i in 0 until n) {
                val a = face[i]
                val b = face[(i + 1) % n]
                if (a in adj.indices && b in adj.indices) {
                    adj[a].add(b)
                    adj[b].add(a)
                }
            }
        }
        return adj
    }
}
