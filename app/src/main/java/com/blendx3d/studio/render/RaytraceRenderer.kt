package com.blendx3d.studio.render

import android.graphics.Bitmap
import android.graphics.Color
import com.blendx3d.studio.engine.Aabb
import com.blendx3d.studio.engine.LightType
import com.blendx3d.studio.engine.Math3D
import com.blendx3d.studio.engine.Ray
import com.blendx3d.studio.engine.Scene
import com.blendx3d.studio.engine.SceneObjectType
import com.blendx3d.studio.engine.Vec2
import com.blendx3d.studio.engine.Vec3
import com.blendx3d.studio.material.PbrMaterial
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.tan

object RaytraceRenderer {

    private data class WorldTri(
        val v0: Vec3,
        val v1: Vec3,
        val v2: Vec3,
        val n0: Vec3,
        val n1: Vec3,
        val n2: Vec3,
        val uv0: Vec2,
        val uv1: Vec2,
        val uv2: Vec2,
        val material: PbrMaterial
    )

    private data class RenderMeshGroup(
        val aabb: Aabb,
        val tris: List<WorldTri>
    )

    private data class LightInfo(
        val position: Vec3,
        val color: Vec3,
        val intensity: Float,
        val type: LightType
    )

    private data class HitRecord(
        val t: Float,
        val point: Vec3,
        val normal: Vec3,
        val uv: Vec2,
        val material: PbrMaterial
    )

    fun render(
        scene: Scene,
        camPos: Vec3,
        camTarget: Vec3,
        fovDeg: Float,
        onProgress: ((Int) -> Unit)? = null,
        shouldCancel: () -> Boolean = { false }
    ): Bitmap {
        val rs = scene.renderSettings
        val width = rs.width.coerceIn(64, 1920)
        val height = rs.height.coerceIn(64, 1920)
        val groups = buildWorldGroups(scene)
        val lights = buildLights(scene)

        val forward = (camTarget - camPos).normalized()
        val worldUp = if (abs(forward.y) > 0.98f) Vec3(0f, 0f, 1f) else Vec3(0f, 1f, 0f)
        val right = forward.cross(worldUp).normalized()
        val up = right.cross(forward).normalized()

        val aspect = width.toFloat() / height.toFloat()
        val halfH = tan(Math3D.degToRad(fovDeg * 0.5f))
        val halfW = halfH * aspect

        val pixels = IntArray(width * height)
        for (y in 0 until height) {
            val ndcY = 1f - 2f * ((y + 0.5f) / height.toFloat())
            val rowOffset = y * width
            if (shouldCancel()) throw java.util.concurrent.CancellationException("Render cancelled")
            for (x in 0 until width) {
                val ndcX = 2f * ((x + 0.5f) / width.toFloat()) - 1f
                val dir = (forward + right * (ndcX * halfW) + up * (ndcY * halfH)).normalized()
                val col = traceRay(Ray(camPos, dir), groups, lights, scene, rs.maxBounces.coerceIn(0, 3), rs.transparentBackground)
                if (col == null) {
                    pixels[rowOffset + x] = 0
                    continue
                }
                val mapped = toneMap(col)
                val r = (mapped.x.coerceIn(0f, 1f) * 255f).toInt()
                val g = (mapped.y.coerceIn(0f, 1f) * 255f).toInt()
                val b = (mapped.z.coerceIn(0f, 1f) * 255f).toInt()
                pixels[rowOffset + x] = Color.argb(255, r, g, b)
            }
            if (onProgress != null && (y % 8 == 0 || y == height - 1)) {
                onProgress(((y + 1) * 100) / height)
            }
        }
        val bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        bmp.setPixels(pixels, 0, width, 0, 0, width, height)
        return bmp
    }

    private fun buildWorldGroups(scene: Scene): List<RenderMeshGroup> {
        val groups = ArrayList<RenderMeshGroup>()
        for (obj in scene.objects) {
            if (!obj.visible || obj.type != SceneObjectType.MESH) continue
            val eval = obj.getEvaluatedMesh()
            eval.ensureUvs()
            val worldMat = scene.worldMatrix(obj)
            val vNormals = eval.computeVertexNormals()
            val tris = ArrayList<WorldTri>()
            var minX = Float.POSITIVE_INFINITY; var minY = Float.POSITIVE_INFINITY; var minZ = Float.POSITIVE_INFINITY
            var maxX = Float.NEGATIVE_INFINITY; var maxY = Float.NEGATIVE_INFINITY; var maxZ = Float.NEGATIVE_INFINITY

            for (fi in eval.faces.indices) {
                val face = eval.faces[fi]
                if (face.size < 3) continue
                val flatN = Math3D.transformDirection(worldMat, eval.computeFaceNormal(fi)).normalized()
                val i0 = face[0]
                for (k in 1 until face.size - 1) {
                    val i1 = face[k]
                    val i2 = face[k + 1]
                    if (i0 !in eval.vertices.indices || i1 !in eval.vertices.indices || i2 !in eval.vertices.indices) continue
                    val p0 = Math3D.transformPoint(worldMat, eval.vertices[i0])
                    val p1 = Math3D.transformPoint(worldMat, eval.vertices[i1])
                    val p2 = Math3D.transformPoint(worldMat, eval.vertices[i2])
                    val n0 = if (obj.material.smoothShading) Math3D.transformDirection(worldMat, vNormals[i0]).normalized() else flatN
                    val n1 = if (obj.material.smoothShading) Math3D.transformDirection(worldMat, vNormals[i1]).normalized() else flatN
                    val n2 = if (obj.material.smoothShading) Math3D.transformDirection(worldMat, vNormals[i2]).normalized() else flatN
                    tris.add(WorldTri(p0, p1, p2, n0, n1, n2, eval.uvs[i0], eval.uvs[i1], eval.uvs[i2], obj.material))
                    for (p in arrayOf(p0, p1, p2)) {
                        if (p.x < minX) minX = p.x; if (p.y < minY) minY = p.y; if (p.z < minZ) minZ = p.z
                        if (p.x > maxX) maxX = p.x; if (p.y > maxY) maxY = p.y; if (p.z > maxZ) maxZ = p.z
                    }
                }
            }
            if (tris.isNotEmpty()) {
                groups.add(RenderMeshGroup(Aabb(Vec3(minX, minY, minZ), Vec3(maxX, maxY, maxZ)), tris))
            }
        }
        return groups
    }

    private fun buildLights(scene: Scene): List<LightInfo> {
        val list = scene.objects
            .filter { it.visible && it.type == SceneObjectType.LIGHT }
            .map { LightInfo(scene.worldPosition(it), it.lightColor, it.lightIntensity, it.lightType) }
        return if (list.isNotEmpty()) list else listOf(LightInfo(Vec3(5f, 7f, 5f), Vec3(1f, 0.97f, 0.92f), 1.4f, LightType.DIRECTIONAL))
    }

    private fun traceRay(ray: Ray, groups: List<RenderMeshGroup>, lights: List<LightInfo>, scene: Scene, depth: Int, primaryTransparent: Boolean = false): Vec3? {
        val hit = intersectScene(ray, groups)
        if (hit == null) {
            if (primaryTransparent) return null
            if (ray.direction.y < -0.001f) {
                val tFloor = -ray.origin.y / ray.direction.y
                if (tFloor > 0.001f && tFloor < 60f) {
                    val fp = ray.origin + ray.direction * tFloor
                    val check = ((kotlin.math.floor(fp.x).toInt() + kotlin.math.floor(fp.z).toInt()) and 1) == 0
                    val base = if (check) Vec3(0.22f, 0.23f, 0.26f) else Vec3(0.16f, 0.17f, 0.20f)
                    val fade = (1f - (tFloor / 45f)).coerceIn(0f, 1f)
                    val sky = sampleSky(ray.direction, scene)
                    var floorLit = base * scene.renderSettings.ambientStrength
                    for (light in lights) {
                        val lDir = if (light.type == LightType.DIRECTIONAL) light.position.normalized() else (light.position - fp).normalized()
                        val shadow = if (scene.renderSettings.shadowsEnabled) {
                            0.25f + 0.75f * shadowVisibility(fp + Vec3(0f, 0.01f, 0f), lDir, groups, Float.POSITIVE_INFINITY, scene, light)
                        } else 1f
                        val ndl = max(0f, lDir.y)
                        floorLit = floorLit + Vec3(base.x * light.color.x, base.y * light.color.y, base.z * light.color.z) * (ndl * light.intensity * 0.55f * shadow)
                    }
                    return sky.lerp(floorLit, fade)
                }
            }
            return sampleSky(ray.direction, scene)
        }

        val mat = hit.material
        val albedo = mat.sampleAlbedo(hit.uv.x, hit.uv.y)
        val n = if (hit.normal.dot(ray.direction) > 0f) -hit.normal else hit.normal
        val viewDir = (-ray.direction).normalized()
        var color = albedo * scene.renderSettings.ambientStrength + mat.emissionColor * mat.emissionStrength

        val rough = mat.roughness.coerceIn(0.05f, 1f)
        val shininess = ((1f - rough) * 96f + 6f)

        for (light in lights) {
            val lVec = if (light.type == LightType.DIRECTIONAL) light.position else light.position - hit.point
            val dist = lVec.length()
            val lDir = lVec.normalized()
            val ndl = max(0f, n.dot(lDir))
            if (ndl <= 0f) continue

            var visibility = 1f
            if (scene.renderSettings.shadowsEnabled) {
                val maxDist = if (light.type == LightType.DIRECTIONAL) Float.POSITIVE_INFINITY else dist
                visibility = shadowVisibility(hit.point + n * 0.008f, lDir, groups, maxDist, scene, light)
                if (visibility <= 0f) continue
            }

            val atten = if (light.type == LightType.DIRECTIONAL) 1f else (1f / (1f + 0.04f * dist * dist))
            val halfV = (lDir + viewDir).normalized()
            val ndh = max(0f, n.dot(halfV))
            val spec = ndh.pow(shininess) * (0.25f + 0.75f * mat.metallic)
            val diffScale = (1f - mat.metallic * 0.75f) * ndl

            val diffColor = Vec3(albedo.x * light.color.x, albedo.y * light.color.y, albedo.z * light.color.z) * diffScale
            val specTint = Vec3(1f, 1f, 1f).lerp(albedo, mat.metallic)
            val specColor = Vec3(specTint.x * light.color.x, specTint.y * light.color.y, specTint.z * light.color.z) * spec
            color = color + (diffColor + specColor) * (light.intensity * atten * visibility)
        }

        if (depth > 0 && scene.renderSettings.reflectionsEnabled) {
            val reflStrength = (mat.metallic * 0.7f + (1f - rough) * 0.25f).coerceIn(0f, 0.85f)
            if (reflStrength > 0.08f) {
                val reflDir = (ray.direction - n * (2f * ray.direction.dot(n))).normalized()
                val reflCol = traceRay(Ray(hit.point + n * 0.008f, reflDir), groups, lights, scene, depth - 1, false)
                if (reflCol != null) color = color.lerp(reflCol, reflStrength)
            }
        }
        return color
    }

    private fun intersectScene(ray: Ray, groups: List<RenderMeshGroup>): HitRecord? {
        var bestT = Float.POSITIVE_INFINITY
        var bestHit: HitRecord? = null
        for (g in groups) {
            val boxT = g.aabb.intersectRay(ray) ?: continue
            if (boxT > bestT) continue
            for (tri in g.tris) {
                val res = intersectTriBary(ray, tri.v0, tri.v1, tri.v2) ?: continue
                val (t, u, v) = res
                if (t < bestT) {
                    bestT = t
                    val w = 1f - u - v
                    val n = (tri.n0 * w + tri.n1 * u + tri.n2 * v).normalized()
                    val uv = Vec2(
                        tri.uv0.x * w + tri.uv1.x * u + tri.uv2.x * v,
                        tri.uv0.y * w + tri.uv1.y * u + tri.uv2.y * v
                    )
                    bestHit = HitRecord(t, ray.origin + ray.direction * t, n, uv, tri.material)
                }
            }
        }
        return bestHit
    }

    /** 1 = fully lit, 0 = fully shadowed. Uses jittered rays over the light's size for soft penumbras. */
    private fun shadowVisibility(
        origin: Vec3,
        dir: Vec3,
        groups: List<RenderMeshGroup>,
        maxDist: Float,
        scene: Scene,
        light: LightInfo
    ): Float {
        val rs = scene.renderSettings
        val samples = rs.shadowSamples.coerceIn(1, 32)
        if (!rs.softShadows || samples <= 1) {
            return if (isOccluded(origin, dir, groups, maxDist)) 0f else 1f
        }
        val spread = if (light.type == LightType.DIRECTIONAL) {
            rs.lightSize * 0.08f
        } else {
            val d = (light.position - origin).length().coerceAtLeast(0.5f)
            (rs.lightSize / d).coerceAtMost(0.6f)
        }
        val helper = if (abs(dir.y) < 0.95f) Vec3(0f, 1f, 0f) else Vec3(1f, 0f, 0f)
        val tangent = dir.cross(helper).normalized()
        val bitangent = dir.cross(tangent).normalized()
        val seedVal = kotlin.math.sin(origin.x * 12.9898f + origin.z * 78.233f + origin.y * 37.719f) * 43758.547f
        val phase = (seedVal - kotlin.math.floor(seedVal)) * 6.2831855f
        var blocked = 0
        for (k in 0 until samples) {
            val r = kotlin.math.sqrt((k + 0.5f) / samples) * spread
            val a = phase + k * 2.3999631f
            val d = (dir + tangent * (kotlin.math.cos(a) * r) + bitangent * (kotlin.math.sin(a) * r)).normalized()
            if (isOccluded(origin, d, groups, maxDist)) blocked++
        }
        return 1f - blocked.toFloat() / samples.toFloat()
    }

    private fun isOccluded(origin: Vec3, dir: Vec3, groups: List<RenderMeshGroup>, maxDist: Float = Float.POSITIVE_INFINITY): Boolean {
        val ray = Ray(origin, dir)
        for (g in groups) {
            val boxT = g.aabb.intersectRay(ray) ?: continue
            if (boxT > maxDist) continue
            for (tri in g.tris) {
                val t = Math3D.rayTriangleIntersect(ray, tri.v0, tri.v1, tri.v2)
                if (t != null && t < maxDist) return true
            }
        }
        return false
    }

    private fun intersectTriBary(ray: Ray, v0: Vec3, v1: Vec3, v2: Vec3): Triple<Float, Float, Float>? {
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
        return if (t > eps) Triple(t, u, v) else null
    }

    private fun sampleSky(dir: Vec3, scene: Scene): Vec3 {
        val t = (dir.y * 0.5f + 0.5f).coerceIn(0f, 1f)
        return scene.renderSettings.skyBottomColor.lerp(scene.renderSettings.skyTopColor, t)
    }

    private fun toneMap(c: Vec3): Vec3 {
        fun aces(x: Float): Float {
            val v = max(0f, x)
            val mapped = (v * (2.51f * v + 0.03f)) / (v * (2.43f * v + 0.59f) + 0.14f)
            return mapped.coerceIn(0f, 1f).pow(1f / 2.2f)
        }
        return Vec3(aces(c.x), aces(c.y), aces(c.z))
    }
}
