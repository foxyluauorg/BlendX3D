package com.blendx3d.studio.mesh

import com.blendx3d.studio.engine.Math3D
import com.blendx3d.studio.engine.SceneObject
import com.blendx3d.studio.engine.Vec3
import kotlin.math.floor

/** Extra Blender-style mesh and object operators. */
object MeshToolsExtra {

    /** Merge by Distance: welds vertices closer than [threshold]. Returns how many vertices were removed. */
    fun mergeByDistance(mesh: EditableMesh, threshold: Float): Int {
        val n = mesh.vertices.size
        if (n == 0) return 0
        val th = threshold.coerceAtLeast(1e-5f)
        val inv = 1f / th
        val target = IntArray(n) { it }
        val cells = HashMap<Long, MutableList<Int>>()
        fun key(x: Int, y: Int, z: Int): Long =
            ((x.toLong() and 0x1FFFFF) shl 42) or ((y.toLong() and 0x1FFFFF) shl 21) or (z.toLong() and 0x1FFFFF)

        for (i in 0 until n) {
            val v = mesh.vertices[i]
            val cx = floor(v.x * inv).toInt()
            val cy = floor(v.y * inv).toInt()
            val cz = floor(v.z * inv).toInt()
            var found = -1
            loop@ for (dx in -1..1) for (dy in -1..1) for (dz in -1..1) {
                val list = cells[key(cx + dx, cy + dy, cz + dz)] ?: continue
                for (j in list) {
                    if (mesh.vertices[j].distanceTo(v) <= th) {
                        found = j
                        break@loop
                    }
                }
            }
            if (found >= 0) {
                target[i] = found
            } else {
                cells.getOrPut(key(cx, cy, cz)) { mutableListOf() }.add(i)
            }
        }

        val newIndex = IntArray(n) { -1 }
        val newVerts = ArrayList<Vec3>()
        val hasUv = mesh.uvs.size == n
        val newUvs = ArrayList<com.blendx3d.studio.engine.Vec2>()
        for (i in 0 until n) {
            if (target[i] == i) {
                newIndex[i] = newVerts.size
                newVerts.add(mesh.vertices[i])
                if (hasUv) newUvs.add(mesh.uvs[i])
            }
        }
        val newFaces = ArrayList<MutableList<Int>>()
        for (f in mesh.faces) {
            val mapped = ArrayList<Int>()
            for (vi in f) {
                val ni = newIndex[target[vi]]
                if (mapped.isEmpty() || mapped.last() != ni) mapped.add(ni)
            }
            while (mapped.size > 1 && mapped.first() == mapped.last()) mapped.removeAt(mapped.size - 1)
            if (mapped.size >= 3) newFaces.add(mapped.toMutableList())
        }
        val removed = n - newVerts.size
        mesh.vertices.clear()
        mesh.vertices.addAll(newVerts)
        mesh.uvs.clear()
        mesh.uvs.addAll(newUvs)
        mesh.faces.clear()
        mesh.faces.addAll(newFaces)
        mesh.clearSelection()
        return removed
    }

    /** Bakes one level of Catmull-Clark style subdivision into the mesh. */
    fun subdivideBake(mesh: EditableMesh): Boolean {
        if (mesh.faces.isEmpty()) return false
        mesh.ensureUvs()
        val mod = MeshModifier(id = "bake_sub", type = ModifierType.SUBDIVISION, subdivLevels = 1)
        val r = ModifierStack.evaluate(mesh, listOf(mod))
        r.ensureUvs()
        mesh.vertices.clear()
        mesh.vertices.addAll(r.vertices)
        mesh.faces.clear()
        mesh.faces.addAll(r.faces)
        mesh.uvs.clear()
        mesh.uvs.addAll(r.uvs)
        mesh.clearSelection()
        return true
    }

    /** Apply Location / Rotation / Scale into the mesh data (Ctrl+A in Blender). */
    fun applyTransform(obj: SceneObject, location: Boolean, rotation: Boolean, scale: Boolean) {
        val m = Math3D.composeMatrix(
            if (location) obj.position else Vec3(),
            if (rotation) obj.rotation else Vec3(),
            if (scale) obj.scale else Vec3(1f, 1f, 1f)
        )
        for (i in obj.mesh.vertices.indices) obj.mesh.vertices[i] = Math3D.transformPoint(m, obj.mesh.vertices[i])
        if (location) { obj.position.x = 0f; obj.position.y = 0f; obj.position.z = 0f }
        if (rotation) { obj.rotation.x = 0f; obj.rotation.y = 0f; obj.rotation.z = 0f }
        if (scale) { obj.scale.x = 1f; obj.scale.y = 1f; obj.scale.z = 1f }
        obj.invalidateMesh()
    }

    /** Origin to Geometry: moves the object origin to the bounding-box center without moving the visible mesh. */
    fun originToGeometry(obj: SceneObject): Boolean {
        val verts = obj.mesh.vertices
        if (verts.isEmpty()) return false
        var mn = Vec3(Float.MAX_VALUE, Float.MAX_VALUE, Float.MAX_VALUE)
        var mx = Vec3(-Float.MAX_VALUE, -Float.MAX_VALUE, -Float.MAX_VALUE)
        for (v in verts) {
            mn = Vec3(minOf(mn.x, v.x), minOf(mn.y, v.y), minOf(mn.z, v.z))
            mx = Vec3(maxOf(mx.x, v.x), maxOf(mx.y, v.y), maxOf(mx.z, v.z))
        }
        val c = (mn + mx) * 0.5f
        for (i in verts.indices) verts[i] = verts[i] - c
        val rs = Math3D.composeMatrix(Vec3(), obj.rotation, obj.scale)
        val shift = Math3D.transformDirection(rs, c)
        obj.position = obj.position + shift
        obj.invalidateMesh()
        return true
    }
}
