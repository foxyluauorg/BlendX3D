package com.blendx3d.studio.mesh

import com.blendx3d.studio.engine.Vec2
import com.blendx3d.studio.engine.Vec3
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

enum class PrimitiveType(val displayName: String) {
    CUBE("Cube"),
    PLANE("Plane"),
    SPHERE("UV Sphere"),
    CYLINDER("Cylinder"),
    CONE("Cone"),
    TORUS("Torus")
}

object PrimitiveFactory {
    fun create(type: PrimitiveType): EditableMesh = when (type) {
        PrimitiveType.CUBE -> createCube()
        PrimitiveType.PLANE -> createPlane()
        PrimitiveType.SPHERE -> createUVSphere()
        PrimitiveType.CYLINDER -> createCylinder()
        PrimitiveType.CONE -> createCone()
        PrimitiveType.TORUS -> createTorus()
    }

    fun createCube(size: Float = 2f): EditableMesh {
        val h = size * 0.5f
        val verts = mutableListOf(
            Vec3(-h, -h, h),
            Vec3(h, -h, h),
            Vec3(h, h, h),
            Vec3(-h, h, h),
            Vec3(-h, -h, -h),
            Vec3(h, -h, -h),
            Vec3(h, h, -h),
            Vec3(-h, h, -h)
        )
        val faces = mutableListOf(
            mutableListOf(0, 1, 2, 3),
            mutableListOf(5, 4, 7, 6),
            mutableListOf(4, 0, 3, 7),
            mutableListOf(1, 5, 6, 2),
            mutableListOf(3, 2, 6, 7),
            mutableListOf(4, 5, 1, 0)
        )
        val uvs = mutableListOf(
            Vec2(0f, 0f), Vec2(1f, 0f), Vec2(1f, 1f), Vec2(0f, 1f),
            Vec2(1f, 0f), Vec2(0f, 0f), Vec2(0f, 1f), Vec2(1f, 1f)
        )
        return EditableMesh(verts, faces, uvs)
    }

    fun createPlane(size: Float = 2f): EditableMesh {
        val h = size * 0.5f
        val verts = mutableListOf(
            Vec3(-h, 0f, h),
            Vec3(h, 0f, h),
            Vec3(h, 0f, -h),
            Vec3(-h, 0f, -h)
        )
        val faces = mutableListOf(mutableListOf(0, 1, 2, 3))
        val uvs = mutableListOf(Vec2(0f, 0f), Vec2(1f, 0f), Vec2(1f, 1f), Vec2(0f, 1f))
        return EditableMesh(verts, faces, uvs)
    }

    fun createUVSphere(radius: Float = 1f, segments: Int = 20, rings: Int = 14): EditableMesh {
        val verts = mutableListOf<Vec3>()
        val uvs = mutableListOf<Vec2>()
        val faces = mutableListOf<MutableList<Int>>()

        for (r in 0..rings) {
            val v = r.toFloat() / rings.toFloat()
            val phi = v * PI.toFloat()
            val y = cos(phi) * radius
            val ringRadius = sin(phi) * radius
            for (s in 0 until segments) {
                val u = s.toFloat() / segments.toFloat()
                val theta = u * (2.0 * PI).toFloat()
                val x = cos(theta) * ringRadius
                val z = sin(theta) * ringRadius
                verts.add(Vec3(x, y, z))
                uvs.add(Vec2(u, v))
            }
        }

        for (r in 0 until rings) {
            for (s in 0 until segments) {
                val nextS = (s + 1) % segments
                val a = r * segments + s
                val b = r * segments + nextS
                val c = (r + 1) * segments + nextS
                val d = (r + 1) * segments + s
                if (r == 0) {
                    faces.add(mutableListOf(a, c, d))
                } else if (r == rings - 1) {
                    faces.add(mutableListOf(a, b, d))
                } else {
                    faces.add(mutableListOf(a, b, c, d))
                }
            }
        }
        return EditableMesh(verts, faces, uvs)
    }

    fun createCylinder(radius: Float = 0.85f, height: Float = 2f, segments: Int = 20): EditableMesh {
        val verts = mutableListOf<Vec3>()
        val uvs = mutableListOf<Vec2>()
        val faces = mutableListOf<MutableList<Int>>()
        val halfH = height * 0.5f

        for (s in 0 until segments) {
            val u = s.toFloat() / segments.toFloat()
            val theta = u * (2.0 * PI).toFloat()
            val x = cos(theta) * radius
            val z = sin(theta) * radius
            verts.add(Vec3(x, halfH, z))
            uvs.add(Vec2(u, 1f))
        }
        for (s in 0 until segments) {
            val u = s.toFloat() / segments.toFloat()
            val theta = u * (2.0 * PI).toFloat()
            val x = cos(theta) * radius
            val z = sin(theta) * radius
            verts.add(Vec3(x, -halfH, z))
            uvs.add(Vec2(u, 0f))
        }
        val topCenter = verts.size
        verts.add(Vec3(0f, halfH, 0f))
        uvs.add(Vec2(0.5f, 0.5f))
        val bottomCenter = verts.size
        verts.add(Vec3(0f, -halfH, 0f))
        uvs.add(Vec2(0.5f, 0.5f))

        for (s in 0 until segments) {
            val nextS = (s + 1) % segments
            val t0 = s
            val t1 = nextS
            val b0 = segments + s
            val b1 = segments + nextS
            faces.add(mutableListOf(t0, b0, b1, t1))
            faces.add(mutableListOf(topCenter, t0, t1))
            faces.add(mutableListOf(bottomCenter, b1, b0))
        }
        return EditableMesh(verts, faces, uvs)
    }

    fun createCone(radius: Float = 0.95f, height: Float = 2f, segments: Int = 20): EditableMesh {
        val verts = mutableListOf<Vec3>()
        val uvs = mutableListOf<Vec2>()
        val faces = mutableListOf<MutableList<Int>>()
        val halfH = height * 0.5f

        val apex = 0
        verts.add(Vec3(0f, halfH, 0f))
        uvs.add(Vec2(0.5f, 1f))

        for (s in 0 until segments) {
            val u = s.toFloat() / segments.toFloat()
            val theta = u * (2.0 * PI).toFloat()
            verts.add(Vec3(cos(theta) * radius, -halfH, sin(theta) * radius))
            uvs.add(Vec2(u, 0f))
        }

        val baseCenter = verts.size
        verts.add(Vec3(0f, -halfH, 0f))
        uvs.add(Vec2(0.5f, 0.5f))

        for (s in 0 until segments) {
            val nextS = (s + 1) % segments
            val b0 = 1 + s
            val b1 = 1 + nextS
            faces.add(mutableListOf(apex, b1, b0))
            faces.add(mutableListOf(baseCenter, b0, b1))
        }
        return EditableMesh(verts, faces, uvs)
    }

    fun createTorus(
        majorRadius: Float = 1.0f,
        minorRadius: Float = 0.35f,
        majorSegments: Int = 24,
        minorSegments: Int = 14
    ): EditableMesh {
        val verts = mutableListOf<Vec3>()
        val uvs = mutableListOf<Vec2>()
        val faces = mutableListOf<MutableList<Int>>()

        for (i in 0 until majorSegments) {
            val u = i.toFloat() / majorSegments.toFloat()
            val phi = u * (2.0 * PI).toFloat()
            val cosPhi = cos(phi)
            val sinPhi = sin(phi)
            for (j in 0 until minorSegments) {
                val v = j.toFloat() / minorSegments.toFloat()
                val theta = v * (2.0 * PI).toFloat()
                val cosTheta = cos(theta)
                val sinTheta = sin(theta)
                val r = majorRadius + minorRadius * cosTheta
                val x = r * cosPhi
                val y = minorRadius * sinTheta
                val z = r * sinPhi
                verts.add(Vec3(x, y, z))
                uvs.add(Vec2(u, v))
            }
        }

        for (i in 0 until majorSegments) {
            val nextI = (i + 1) % majorSegments
            for (j in 0 until minorSegments) {
                val nextJ = (j + 1) % minorSegments
                val a = i * minorSegments + j
                val b = nextI * minorSegments + j
                val c = nextI * minorSegments + nextJ
                val d = i * minorSegments + nextJ
                faces.add(mutableListOf(a, b, c, d))
            }
        }
        return EditableMesh(verts, faces, uvs)
    }
}
