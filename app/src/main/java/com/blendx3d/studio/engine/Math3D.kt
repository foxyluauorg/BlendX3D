package com.blendx3d.studio.engine

import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

data class Vec2(var x: Float = 0f, var y: Float = 0f) {
    fun copyVec(): Vec2 = Vec2(x, y)
}

data class Vec3(var x: Float = 0f, var y: Float = 0f, var z: Float = 0f) {
    operator fun plus(o: Vec3): Vec3 = Vec3(x + o.x, y + o.y, z + o.z)
    operator fun minus(o: Vec3): Vec3 = Vec3(x - o.x, y - o.y, z - o.z)
    operator fun times(s: Float): Vec3 = Vec3(x * s, y * s, z * s)
    operator fun div(s: Float): Vec3 = if (abs(s) > 1e-7f) Vec3(x / s, y / s, z / s) else Vec3()
    operator fun unaryMinus(): Vec3 = Vec3(-x, -y, -z)

    fun dot(o: Vec3): Float = x * o.x + y * o.y + z * o.z

    fun cross(o: Vec3): Vec3 = Vec3(
        y * o.z - z * o.y,
        z * o.x - x * o.z,
        x * o.y - y * o.x
    )

    fun lengthSq(): Float = x * x + y * y + z * z

    fun length(): Float = sqrt(lengthSq())

    fun normalized(): Vec3 {
        val len = length()
        return if (len > 1e-7f) Vec3(x / len, y / len, z / len) else Vec3(0f, 1f, 0f)
    }

    fun distanceTo(o: Vec3): Float = (this - o).length()

    fun lerp(target: Vec3, t: Float): Vec3 = Vec3(
        x + (target.x - x) * t,
        y + (target.y - y) * t,
        z + (target.z - z) * t
    )

    fun copyVec(): Vec3 = Vec3(x, y, z)

    fun setFrom(o: Vec3) {
        x = o.x
        y = o.y
        z = o.z
    }
}

data class Ray(val origin: Vec3, val direction: Vec3)

data class Aabb(val min: Vec3, val max: Vec3) {
    fun center(): Vec3 = Vec3(
        (min.x + max.x) * 0.5f,
        (min.y + max.y) * 0.5f,
        (min.z + max.z) * 0.5f
    )

    fun extents(): Vec3 = Vec3(
        (max.x - min.x) * 0.5f,
        (max.y - min.y) * 0.5f,
        (max.z - min.z) * 0.5f
    )

    fun intersectRay(ray: Ray): Float? {
        var tMin = Float.NEGATIVE_INFINITY
        var tMax = Float.POSITIVE_INFINITY

        val origins = floatArrayOf(ray.origin.x, ray.origin.y, ray.origin.z)
        val dirs = floatArrayOf(ray.direction.x, ray.direction.y, ray.direction.z)
        val mins = floatArrayOf(min.x, min.y, min.z)
        val maxs = floatArrayOf(max.x, max.y, max.z)

        for (i in 0..2) {
            if (abs(dirs[i]) < 1e-7f) {
                if (origins[i] < mins[i] || origins[i] > maxs[i]) return null
            } else {
                var t1 = (mins[i] - origins[i]) / dirs[i]
                var t2 = (maxs[i] - origins[i]) / dirs[i]
                if (t1 > t2) {
                    val tmp = t1
                    t1 = t2
                    t2 = tmp
                }
                tMin = max(tMin, t1)
                tMax = min(tMax, t2)
                if (tMin > tMax) return null
            }
        }
        return if (tMax >= 0f) max(0f, tMin) else null
    }
}

