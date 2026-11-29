package com.blendx3d.studio.engine

import kotlin.math.abs
import kotlin.math.asin
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin

/** Exact 3x3 rotation helpers (row-major) that match Math3D.composeMatrix: R = Rz * Ry * Rx. */
object GizmoMath {
    private const val RAD2DEG = 57.29577951308232f

    fun identity3(): FloatArray = floatArrayOf(1f, 0f, 0f, 0f, 1f, 0f, 0f, 0f, 1f)

    fun mul3(a: FloatArray, b: FloatArray): FloatArray {
        val o = FloatArray(9)
        for (r in 0 until 3) {
            for (c in 0 until 3) {
                var s = 0f
                for (k in 0 until 3) s += a[r * 3 + k] * b[k * 3 + c]
                o[r * 3 + c] = s
            }
        }
        return o
    }

    fun transpose3(a: FloatArray): FloatArray =
        floatArrayOf(a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8])

    fun apply3(m: FloatArray, v: Vec3): Vec3 = Vec3(
        m[0] * v.x + m[1] * v.y + m[2] * v.z,
        m[3] * v.x + m[4] * v.y + m[5] * v.z,
        m[6] * v.x + m[7] * v.y + m[8] * v.z
    )

    /** Right-handed rotation of [angleRad] about the unit vector [axis] (Rodrigues). */
    fun axisAngle(axis: Vec3, angleRad: Float): FloatArray {
        val a = axis.normalized()
        val c = cos(angleRad)
        val s = sin(angleRad)
        val t = 1f - c
        return floatArrayOf(
            t * a.x * a.x + c, t * a.x * a.y - s * a.z, t * a.x * a.z + s * a.y,
            t * a.x * a.y + s * a.z, t * a.y * a.y + c, t * a.y * a.z - s * a.x,
            t * a.x * a.z - s * a.y, t * a.y * a.z + s * a.x, t * a.z * a.z + c
        )
    }

    fun eulerToMat3(rotDeg: Vec3): FloatArray {
        val x = Math3D.degToRad(rotDeg.x)
        val y = Math3D.degToRad(rotDeg.y)
        val z = Math3D.degToRad(rotDeg.z)
        val rx = axisAngle(Vec3(1f, 0f, 0f), x)
        val ry = axisAngle(Vec3(0f, 1f, 0f), y)
        val rz = axisAngle(Vec3(0f, 0f, 1f), z)
        return mul3(rz, mul3(ry, rx))
    }

    fun mat3ToEuler(r: FloatArray): Vec3 {
        val sinB = (-r[6]).coerceIn(-1f, 1f)
        val beta = asin(sinB)
        val x: Float
        val z: Float
        if (abs(sinB) < 0.99999f) {
            x = atan2(r[7], r[8])
            z = atan2(r[3], r[0])
        } else {
            z = 0f
            x = if (sinB > 0f) atan2(r[1], r[4]) else atan2(-r[1], r[4])
        }
        return Vec3(x * RAD2DEG, beta * RAD2DEG, z * RAD2DEG)
    }

    /** World-space orthonormal axes (columns of the upper 3x3 of a column-major 4x4). */
    fun axesOfMatrix(m: FloatArray): Array<Vec3> = arrayOf(
        Vec3(m[0], m[1], m[2]).normalized(),
        Vec3(m[4], m[5], m[6]).normalized(),
        Vec3(m[8], m[9], m[10]).normalized()
    )

    fun mat3FromAxes(axes: Array<Vec3>): FloatArray = floatArrayOf(
        axes[0].x, axes[1].x, axes[2].x,
        axes[0].y, axes[1].y, axes[2].y,
        axes[0].z, axes[1].z, axes[2].z
    )

    fun component(v: Vec3, k: Int): Float = when (k) { 0 -> v.x; 1 -> v.y; else -> v.z }

    fun withComponent(v: Vec3, k: Int, value: Float): Vec3 = when (k) {
        0 -> Vec3(value, v.y, v.z)
        1 -> Vec3(v.x, value, v.z)
        else -> Vec3(v.x, v.y, value)
    }

    /** Intersection of a ray with the plane through [point] with [normal]; null if parallel or behind. */
    fun rayPlane(ray: Ray, point: Vec3, normal: Vec3): Vec3? {
        val denom = ray.direction.dot(normal)
        if (abs(denom) < 1e-4f) return null
        val t = (point - ray.origin).dot(normal) / denom
        if (t < 0f) return null
        return ray.origin + ray.direction * t
    }

    /** Two unit vectors u, w spanning the plane perpendicular to [axis] (w = axis x u). */
    fun planeBasis(axis: Vec3): Pair<Vec3, Vec3> {
        val a = axis.normalized()
        val helper = if (abs(a.y) < 0.9f) Vec3(0f, 1f, 0f) else Vec3(1f, 0f, 0f)
        val u = helper.cross(a).normalized()
        val w = a.cross(u).normalized()
        return Pair(u, w)
    }

    fun angleInPlane(v: Vec3, u: Vec3, w: Vec3): Float = atan2(v.dot(w), v.dot(u))

    fun wrapPi(a: Float): Float {
        var r = a
        val twoPi = 6.2831855f
        while (r > 3.1415927f) r -= twoPi
        while (r < -3.1415927f) r += twoPi
        return r
    }
}
