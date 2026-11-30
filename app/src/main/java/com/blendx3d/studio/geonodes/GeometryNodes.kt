package com.blendx3d.studio.geonodes

import com.blendx3d.studio.engine.Vec2
import com.blendx3d.studio.engine.Vec3
import com.blendx3d.studio.mesh.EditSelectionMode
import com.blendx3d.studio.mesh.EditableMesh
import com.blendx3d.studio.mesh.MeshModifier
import com.blendx3d.studio.mesh.MeshOperations
import com.blendx3d.studio.mesh.ModifierStack
import com.blendx3d.studio.mesh.ModifierType
import com.blendx3d.studio.mesh.PrimitiveFactory
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.roundToInt
import kotlin.math.sin

class ParamDef(val name: String, val min: Float, val max: Float, val default: Float, val integer: Boolean = false)

enum class GeoNodeType(val displayName: String, val isSource: Boolean, val params: List<ParamDef>) {
    GRID("Grid", true, listOf(ParamDef("Size", 0.5f, 20f, 6f), ParamDef("Resolution", 2f, 64f, 24f, true))),
    CUBE("Cube", true, listOf(ParamDef("Size", 0.2f, 10f, 2f))),
    SPHERE("UV Sphere", true, listOf(ParamDef("Radius", 0.1f, 6f, 1f), ParamDef("Segments", 4f, 48f, 20f, true), ParamDef("Rings", 3f, 32f, 12f, true))),
    CYLINDER("Cylinder", true, listOf(ParamDef("Radius", 0.1f, 5f, 0.8f), ParamDef("Height", 0.2f, 12f, 2f), ParamDef("Segments", 3f, 48f, 16f, true))),
    CONE("Cone", true, listOf(ParamDef("Radius", 0.1f, 5f, 0.9f), ParamDef("Height", 0.2f, 12f, 2f), ParamDef("Segments", 3f, 48f, 16f, true))),
    TORUS("Torus", true, listOf(ParamDef("Major", 0.3f, 6f, 1f), ParamDef("Minor", 0.05f, 2f, 0.3f), ParamDef("Segments", 4f, 48f, 24f, true))),
    TRANSFORM("Transform", false, listOf(
        ParamDef("Move X", -10f, 10f, 0f), ParamDef("Move Y", -10f, 10f, 0f), ParamDef("Move Z", -10f, 10f, 0f),
        ParamDef("Rotate Y", -180f, 180f, 0f), ParamDef("Scale", 0.05f, 5f, 1f))),
    ARRAY_LINEAR("Array Linear", false, listOf(
        ParamDef("Count", 1f, 32f, 4f, true), ParamDef("Offset X", -8f, 8f, 2.2f), ParamDef("Offset Y", -8f, 8f, 0f), ParamDef("Offset Z", -8f, 8f, 0f))),
    ARRAY_RADIAL("Array Radial", false, listOf(ParamDef("Count", 1f, 48f, 8f, true))),
    TWIST("Twist", false, listOf(ParamDef("Degrees / unit", -360f, 360f, 45f))),
    WAVE("Wave", false, listOf(ParamDef("Amplitude", 0f, 3f, 0.4f), ParamDef("Frequency", 0.1f, 8f, 1.5f))),
    NOISE("Noise Displace", false, listOf(ParamDef("Strength", 0f, 2f, 0.3f), ParamDef("Scale", 0.2f, 8f, 1.5f), ParamDef("Seed", 0f, 100f, 1f, true))),
    SUBDIVIDE("Subdivide", false, listOf(ParamDef("Levels", 1f, 3f, 1f, true))),
    BEVEL("Bevel", false, listOf(ParamDef("Width", 0.03f, 0.45f, 0.12f))),
    EXTRUDE("Extrude Faces", false, listOf(ParamDef("Distance", -2f, 3f, 0.4f))),
    INSET("Inset Faces", false, listOf(ParamDef("Factor", 0.05f, 0.85f, 0.25f))),
    MIRROR("Mirror", false, listOf(ParamDef("Axis (0=X 1=Y 2=Z)", 0f, 2f, 0f, true)))
}

class GeoNode(val type: GeoNodeType, val values: FloatArray = FloatArray(type.params.size) { type.params[it].default }) {
    fun v(i: Int): Float = values.getOrElse(i) { type.params.getOrNull(i)?.default ?: 0f }
    fun iv(i: Int): Int = v(i).roundToInt()
    fun copyNode(): GeoNode = GeoNode(type, values.copyOf())
}

object GeometryNodes {
    const val MAX_VERTICES = 250_000

    /** Shared, in-memory node chain that survives closing the dialog. */
    val chain: MutableList<GeoNode> = mutableListOf(
        GeoNode(GeoNodeType.CYLINDER),
        GeoNode(GeoNodeType.TWIST),
        GeoNode(GeoNodeType.ARRAY_RADIAL)
    )

    fun presetChain(name: String): List<GeoNode> = when (name) {
        "Spiral Tower" -> listOf(
            GeoNode(GeoNodeType.CUBE, floatArrayOf(1.2f)),
            GeoNode(GeoNodeType.ARRAY_LINEAR, floatArrayOf(10f, 0f, 1.1f, 0f)),
            GeoNode(GeoNodeType.TWIST, floatArrayOf(18f))
        )
        "Radial Flower" -> listOf(
            GeoNode(GeoNodeType.SPHERE, floatArrayOf(0.5f, 16f, 10f)),
            GeoNode(GeoNodeType.TRANSFORM, floatArrayOf(1.6f, 0f, 0f, 0f, 1f)),
            GeoNode(GeoNodeType.ARRAY_RADIAL, floatArrayOf(10f))
        )
        "Noise Rock" -> listOf(
            GeoNode(GeoNodeType.SPHERE, floatArrayOf(1.4f, 28f, 18f)),
            GeoNode(GeoNodeType.NOISE, floatArrayOf(0.45f, 1.6f, 7f))
        )
        else -> listOf(
            GeoNode(GeoNodeType.GRID, floatArrayOf(8f, 40f)),
            GeoNode(GeoNodeType.WAVE, floatArrayOf(0.5f, 1.2f))
        )
    }

    val presetNames = listOf("Spiral Tower", "Radial Flower", "Noise Rock", "Wavy Grid")

    fun evaluate(nodes: List<GeoNode>): EditableMesh {
        var current: EditableMesh? = null
        for (node in nodes) {
            current = if (node.type.isSource) {
                val src = makeSource(node)
                val c = current
                if (c == null) src else join(c, src)
            } else {
                applyOp(current ?: PrimitiveFactory.createCube(2f), node)
            }
            if (current.vertices.size > MAX_VERTICES) {
                throw IllegalStateException("Too many vertices (${current.vertices.size}). Lower a count or resolution.")
            }
        }
        val result = current ?: PrimitiveFactory.createCube(2f)
        result.ensureUvs()
        result.clearSelection()
        return result
    }

    private fun makeSource(n: GeoNode): EditableMesh = when (n.type) {
        GeoNodeType.GRID -> grid(n.v(0), n.iv(1).coerceIn(2, 64))
        GeoNodeType.CUBE -> PrimitiveFactory.createCube(n.v(0))
        GeoNodeType.SPHERE -> PrimitiveFactory.createUVSphere(n.v(0), n.iv(1).coerceIn(4, 48), n.iv(2).coerceIn(3, 32))
        GeoNodeType.CYLINDER -> PrimitiveFactory.createCylinder(n.v(0), n.v(1), n.iv(2).coerceIn(3, 48))
        GeoNodeType.CONE -> PrimitiveFactory.createCone(n.v(0), n.v(1), n.iv(2).coerceIn(3, 48))
        else -> PrimitiveFactory.createTorus(n.v(0), n.v(1), n.iv(2).coerceIn(4, 48), 12)
    }

    private fun grid(size: Float, res: Int): EditableMesh {
        val m = EditableMesh()
        for (z in 0..res) {
            for (x in 0..res) {
                val fx = x.toFloat() / res
                val fz = z.toFloat() / res
                m.vertices.add(Vec3((fx - 0.5f) * size, 0f, (fz - 0.5f) * size))
                m.uvs.add(Vec2(fx, fz))
            }
        }
        val stride = res + 1
        for (z in 0 until res) {
            for (x in 0 until res) {
                val a = z * stride + x
                m.faces.add(mutableListOf(a, a + stride, a + stride + 1, a + 1))
            }
        }
        return m
    }

    fun join(a: EditableMesh, b: EditableMesh): EditableMesh {
        a.ensureUvs()
        b.ensureUvs()
        val out = a.deepCopy()
        out.clearSelection()
        val base = out.vertices.size
        for (v in b.vertices) out.vertices.add(v.copyVec())
        for (uv in b.uvs.take(b.vertices.size)) out.uvs.add(uv.copyVec())
        for (f in b.faces) out.faces.add(f.map { it + base }.toMutableList())
        return out
    }

    private fun applyOp(src: EditableMesh, n: GeoNode): EditableMesh {
        val m = src.deepCopy()
        m.ensureUvs()
        when (n.type) {
            GeoNodeType.TRANSFORM -> {
                val ang = (n.v(3) * PI / 180.0).toFloat()
                val c = cos(ang)
                val s = sin(ang)
                val sc = n.v(4)
                for (i in m.vertices.indices) {
                    val v = m.vertices[i]
                    val x = v.x * sc
                    val y = v.y * sc
                    val z = v.z * sc
                    m.vertices[i] = Vec3(x * c + z * s + n.v(0), y + n.v(1), -x * s + z * c + n.v(2))
                }
                return m
            }
            GeoNodeType.ARRAY_LINEAR -> {
                val count = n.iv(0).coerceIn(1, 32)
                var out = m
                for (k in 1 until count) {
                    val copy = m.deepCopy()
                    val off = Vec3(n.v(1) * k, n.v(2) * k, n.v(3) * k)
                    for (i in copy.vertices.indices) copy.vertices[i] = copy.vertices[i] + off
                    out = join(out, copy)
                    if (out.vertices.size > MAX_VERTICES) break
                }
                return out
            }
            GeoNodeType.ARRAY_RADIAL -> {
                val count = n.iv(0).coerceIn(1, 48)
                var out = m
                for (k in 1 until count) {
                    val ang = (2.0 * PI * k / count).toFloat()
                    val c = cos(ang)
                    val s = sin(ang)
                    val copy = m.deepCopy()
                    for (i in copy.vertices.indices) {
                        val v = copy.vertices[i]
                        copy.vertices[i] = Vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c)
                    }
                    out = join(out, copy)
                    if (out.vertices.size > MAX_VERTICES) break
                }
                return out
            }
            GeoNodeType.TWIST -> {
                val perUnit = (n.v(0) * PI / 180.0).toFloat()
                for (i in m.vertices.indices) {
                    val v = m.vertices[i]
                    val a = v.y * perUnit
                    val c = cos(a)
                    val s = sin(a)
                    m.vertices[i] = Vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c)
                }
                return m
            }
            GeoNodeType.WAVE -> {
                val amp = n.v(0)
                val freq = n.v(1)
                for (i in m.vertices.indices) {
                    val v = m.vertices[i]
                    m.vertices[i] = Vec3(v.x, v.y + amp * sin(freq * v.x) * cos(freq * v.z), v.z)
                }
                return m
            }
            GeoNodeType.NOISE -> {
                val normals = m.computeVertexNormals()
                val str = n.v(0)
                val sc = n.v(1)
                val seed = n.v(2)
                for (i in m.vertices.indices) {
                    val v = m.vertices[i]
                    val nz = valueNoise3(v.x * sc + seed * 13.1f, v.y * sc + seed * 7.7f, v.z * sc + seed * 3.3f) - 0.5f
                    m.vertices[i] = v + normals[i] * (nz * 2f * str)
                }
                return m
            }
            GeoNodeType.SUBDIVIDE -> {
                val mod = MeshModifier(id = "geo_sub", type = ModifierType.SUBDIVISION, subdivLevels = n.iv(0).coerceIn(1, 3))
                return ModifierStack.evaluate(m, listOf(mod))
            }
            GeoNodeType.BEVEL -> {
                MeshOperations.bevelMesh(m, n.v(0))
                return m
            }
            GeoNodeType.EXTRUDE -> {
                m.selectAll(EditSelectionMode.FACE)
                MeshOperations.extrudeSelectedFaces(m, n.v(0))
                m.clearSelection()
                return m
            }
            GeoNodeType.INSET -> {
                m.selectAll(EditSelectionMode.FACE)
                MeshOperations.insetSelectedFaces(m, n.v(0))
                m.clearSelection()
                return m
            }
            GeoNodeType.MIRROR -> {
                val axis = n.iv(0).coerceIn(0, 2)
                val mod = MeshModifier(
                    id = "geo_mir", type = ModifierType.MIRROR,
                    mirrorX = axis == 0, mirrorY = axis == 1, mirrorZ = axis == 2
                )
                return ModifierStack.evaluate(m, listOf(mod))
            }
            else -> return m
        }
    }

    private fun hash3(x: Int, y: Int, z: Int): Float {
        var n = x * 374761393 + y * 668265263 + z * 1274126177
        n = (n xor (n shr 13)) * 1103515245
        n = n xor (n shr 16)
        return (n and 0x7FFFFFFF).toFloat() / 0x7FFFFFFF.toFloat()
    }

    private fun valueNoise3(x: Float, y: Float, z: Float): Float {
        val xi = floor(x).toInt()
        val yi = floor(y).toInt()
        val zi = floor(z).toInt()
        val xf = x - xi
        val yf = y - yi
        val zf = z - zi
        val u = xf * xf * (3f - 2f * xf)
        val v = yf * yf * (3f - 2f * yf)
        val w = zf * zf * (3f - 2f * zf)
        fun lerp(a: Float, b: Float, t: Float) = a + (b - a) * t
        val c00 = lerp(hash3(xi, yi, zi), hash3(xi + 1, yi, zi), u)
        val c10 = lerp(hash3(xi, yi + 1, zi), hash3(xi + 1, yi + 1, zi), u)
        val c01 = lerp(hash3(xi, yi, zi + 1), hash3(xi + 1, yi, zi + 1), u)
        val c11 = lerp(hash3(xi, yi + 1, zi + 1), hash3(xi + 1, yi + 1, zi + 1), u)
        return lerp(lerp(c00, c10, v), lerp(c01, c11, v), w)
    }
}
