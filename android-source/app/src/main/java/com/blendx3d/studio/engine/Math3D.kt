package com.blendx3d.studio.engine

import android.opengl.Matrix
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

object Math3D {
    fun degToRad(deg: Float): Float = (deg * PI / 180.0).toFloat()

    fun identityMat4(): FloatArray {
        val m = FloatArray(16)
        Matrix.setIdentityM(m, 0)
        return m
    }

    fun composeMatrix(pos: Vec3, rotDeg: Vec3, scale: Vec3): FloatArray {
        val m = FloatArray(16)
        Matrix.setIdentityM(m, 0)
        Matrix.translateM(m, 0, pos.x, pos.y, pos.z)
        if (rotDeg.z != 0f) Matrix.rotateM(m, 0, rotDeg.z, 0f, 0f, 1f)
        if (rotDeg.y != 0f) Matrix.rotateM(m, 0, rotDeg.y, 0f, 1f, 0f)
        if (rotDeg.x != 0f) Matrix.rotateM(m, 0, rotDeg.x, 1f, 0f, 0f)
        Matrix.scaleM(m, 0, scale.x, scale.y, scale.z)
        return m
    }

    fun multiplyMat4(lhs: FloatArray, rhs: FloatArray): FloatArray {
        val out = FloatArray(16)
        Matrix.multiplyMM(out, 0, lhs, 0, rhs, 0)
        return out
    }

    fun invertMat4(m: FloatArray): FloatArray? {
        val inv = FloatArray(16)
        return if (Matrix.invertM(inv, 0, m, 0)) inv else null
    }

    fun transformPoint(m: FloatArray, p: Vec3): Vec3 {
        val out = FloatArray(4)
        Matrix.multiplyMV(out, 0, m, 0, floatArrayOf(p.x, p.y, p.z, 1f), 0)
        val w = if (abs(out[3]) > 1e-7f) out[3] else 1f
        return Vec3(out[0] / w, out[1] / w, out[2] / w)
    }

    fun transformDirection(m: FloatArray, d: Vec3): Vec3 {
        val out = FloatArray(4)
        Matrix.multiplyMV(out, 0, m, 0, floatArrayOf(d.x, d.y, d.z, 0f), 0)
        return Vec3(out[0], out[1], out[2])
    }

    fun projectToScreen(worldPos: Vec3, vpMatrix: FloatArray, width: Int, height: Int): Vec3? {
        val clip = FloatArray(4)
        Matrix.multiplyMV(clip, 0, vpMatrix, 0, floatArrayOf(worldPos.x, worldPos.y, worldPos.z, 1f), 0)
        if (clip[3] <= 1e-5f) return null
        val ndcX = clip[0] / clip[3]
        val ndcY = clip[1] / clip[3]
        val ndcZ = clip[2] / clip[3]
        val sx = (ndcX * 0.5f + 0.5f) * width
        val sy = (1f - (ndcY * 0.5f + 0.5f)) * height
        return Vec3(sx, sy, ndcZ * 0.5f + 0.5f)
    }

    fun screenToRay(screenX: Float, screenY: Float, width: Int, height: Int, invVpMatrix: FloatArray): Ray {
        val w = max(1, width).toFloat()
        val h = max(1, height).toFloat()
        val ndcX = (2f * screenX / w) - 1f
        val ndcY = 1f - (2f * screenY / h)
        val nearClip = floatArrayOf(ndcX, ndcY, -1f, 1f)
        val farClip = floatArrayOf(ndcX, ndcY, 1f, 1f)
        val nearWorld = FloatArray(4)
        val farWorld = FloatArray(4)
        Matrix.multiplyMV(nearWorld, 0, invVpMatrix, 0, nearClip, 0)
        Matrix.multiplyMV(farWorld, 0, invVpMatrix, 0, farClip, 0)
        val nw = if (abs(nearWorld[3]) > 1e-7f) nearWorld[3] else 1f
        val fw = if (abs(farWorld[3]) > 1e-7f) farWorld[3] else 1f
        val origin = Vec3(nearWorld[0] / nw, nearWorld[1] / nw, nearWorld[2] / nw)
        val target = Vec3(farWorld[0] / fw, farWorld[1] / fw, farWorld[2] / fw)
        return Ray(origin, (target - origin).normalized())
    }

    fun rayTriangleIntersect(ray: Ray, v0: Vec3, v1: Vec3, v2: Vec3): Float? {
        val eps = 1e-6f
        val e1 = v1 - v0
        val e2 = v2 - v0
        val h = ray.direction.cross(e2)
        val a = e1.dot(h)
        if (abs(a) < eps) return null
        val f = 1f / a
        val s = ray.origin - v0
        val u = f * s.dot(h)
        if (u < 0f || u > 1f) return null
        val q = s.cross(e1)
        val v = f * ray.direction.dot(q)
        if (v < 0f || u + v > 1f) return null
        val t = f * e2.dot(q)
        return if (t > eps) t else null
    }

    fun closestAxisParam(ray: Ray, axisOrigin: Vec3, axisDir: Vec3): Float {
        val u = axisDir.normalized()
        val v = ray.direction.normalized()
        val w0 = axisOrigin - ray.origin
        val a = u.dot(u)
        val b = u.dot(v)
        val c = v.dot(v)
        val d = u.dot(w0)
        val e = v.dot(w0)
        val denom = a * c - b * b
        if (abs(denom) < 1e-6f) return 0f
        return (b * e - c * d) / denom
    }

    fun pointToSegmentDist2D(px: Float, py: Float, x1: Float, y1: Float, x2: Float, y2: Float): Float {
        val dx = x2 - x1
        val dy = y2 - y1
        val lenSq = dx * dx + dy * dy
        if (lenSq < 1e-6f) {
            val rx = px - x1
            val ry = py - y1
            return sqrt(rx * rx + ry * ry)
        }
        val t = (((px - x1) * dx + (py - y1) * dy) / lenSq).coerceIn(0f, 1f)
        val cx = x1 + t * dx
        val cy = y1 + t * dy
        val rx = px - cx
        val ry = py - cy
        return sqrt(rx * rx + ry * ry)
    }

    fun transformAabb(aabb: Aabb, m: FloatArray): Aabb {
        val xs = floatArrayOf(aabb.min.x, aabb.max.x)
        val ys = floatArrayOf(aabb.min.y, aabb.max.y)
        val zs = floatArrayOf(aabb.min.z, aabb.max.z)
        var minX = Float.POSITIVE_INFINITY
        var minY = Float.POSITIVE_INFINITY
        var minZ = Float.POSITIVE_INFINITY
        var maxX = Float.NEGATIVE_INFINITY
        var maxY = Float.NEGATIVE_INFINITY
        var maxZ = Float.NEGATIVE_INFINITY
        for (x in xs) {
            for (y in ys) {
                for (z in zs) {
                    val p = transformPoint(m, Vec3(x, y, z))
                    if (p.x < minX) minX = p.x
                    if (p.y < minY) minY = p.y
                    if (p.z < minZ) minZ = p.z
                    if (p.x > maxX) maxX = p.x
                    if (p.y > maxY) maxY = p.y
                    if (p.z > maxZ) maxZ = p.z
                }
            }
        }
        return Aabb(Vec3(minX, minY, minZ), Vec3(maxX, maxY, maxZ))
    }
}
