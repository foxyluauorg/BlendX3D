package com.blendx3d.studio.io

import com.blendx3d.studio.animation.Keyframe
import com.blendx3d.studio.engine.LightType
import com.blendx3d.studio.engine.RenderSettings
import com.blendx3d.studio.engine.Scene
import com.blendx3d.studio.engine.SceneObject
import com.blendx3d.studio.engine.SceneObjectType
import com.blendx3d.studio.engine.ShadingMode
import com.blendx3d.studio.engine.Vec2
import com.blendx3d.studio.engine.Vec3
import com.blendx3d.studio.material.MaterialNodeGraph
import com.blendx3d.studio.material.NodeConnection
import com.blendx3d.studio.material.PbrMaterial
import com.blendx3d.studio.material.ProceduralTextureType
import com.blendx3d.studio.material.TextureIO
import com.blendx3d.studio.material.ShaderNode
import com.blendx3d.studio.material.ShaderNodeType
import com.blendx3d.studio.mesh.EditableMesh
import com.blendx3d.studio.mesh.MeshModifier
import com.blendx3d.studio.mesh.ModifierType
import com.blendx3d.studio.physics.PhysicsBody
import com.blendx3d.studio.physics.PhysicsBodyType
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

object BlendX3DFormat {
    const val EXTENSION = ".bx3d"
    const val FORMAT_ID = "BlendX3D-Project"
    const val VERSION = "1.0"

    fun serialize(scene: Scene): String {
        val root = JSONObject()
        root.put("format", FORMAT_ID)
        root.put("version", VERSION)
        root.put("projectName", scene.projectName)
        root.put("activeObjectId", scene.activeObjectId ?: JSONObject.NULL)
        root.put("activeCameraId", scene.activeCameraId ?: JSONObject.NULL)
        root.put("useSceneCamera", scene.useSceneCamera)
        root.put("cursor3D", vec3ToJson(scene.cursor3D))
        root.put("currentFrame", scene.currentFrame)
        root.put("startFrame", scene.startFrame)
        root.put("endFrame", scene.endFrame)
        root.put("fps", scene.fps)
        root.put("shadingMode", scene.shadingMode.name)
        root.put("showGrid", scene.showGrid)
        root.put("showWireOverlay", scene.showWireOverlay)

        val rs = JSONObject()
        rs.put("width", scene.renderSettings.width)
        rs.put("height", scene.renderSettings.height)
        rs.put("maxBounces", scene.renderSettings.maxBounces)
        rs.put("shadowsEnabled", scene.renderSettings.shadowsEnabled)
        rs.put("skyTopColor", vec3ToJson(scene.renderSettings.skyTopColor))
        rs.put("skyBottomColor", vec3ToJson(scene.renderSettings.skyBottomColor))
        rs.put("ambientStrength", scene.renderSettings.ambientStrength.toDouble())
        rs.put("softShadows", scene.renderSettings.softShadows)
        rs.put("shadowSamples", scene.renderSettings.shadowSamples)
        rs.put("lightSize", scene.renderSettings.lightSize.toDouble())
        rs.put("reflectionsEnabled", scene.renderSettings.reflectionsEnabled)
        rs.put("transparentBackground", scene.renderSettings.transparentBackground)
        root.put("renderSettings", rs)

        val objsArr = JSONArray()
        for (obj in scene.objects) {
            objsArr.put(objectToJson(obj))
        }
        root.put("objects", objsArr)
        return root.toString(2)
    }

    fun deserialize(jsonText: String): Scene {
        val root = JSONObject(jsonText)
        val scene = Scene()
        scene.projectName = root.optString("projectName", "Untitled")
        scene.activeObjectId = if (root.isNull("activeObjectId")) null else root.optString("activeObjectId", "").ifEmpty { null }
        scene.activeCameraId = if (root.isNull("activeCameraId")) null else root.optString("activeCameraId", "").ifEmpty { null }
        scene.useSceneCamera = root.optBoolean("useSceneCamera", false)
        if (root.has("cursor3D")) scene.cursor3D = jsonToVec3(root.getJSONArray("cursor3D"))
        scene.currentFrame = root.optInt("currentFrame", 1)
        scene.startFrame = root.optInt("startFrame", 1)
        scene.endFrame = root.optInt("endFrame", 120)
        scene.fps = root.optInt("fps", 24)
        scene.shadingMode = runCatching {
            ShadingMode.valueOf(root.optString("shadingMode", ShadingMode.MATERIAL.name))
        }.getOrDefault(ShadingMode.MATERIAL)
        scene.showGrid = root.optBoolean("showGrid", true)
        scene.showWireOverlay = root.optBoolean("showWireOverlay", false)

        if (root.has("renderSettings")) {
            val rs = root.getJSONObject("renderSettings")
            scene.renderSettings = RenderSettings(
                width = rs.optInt("width", 640),
                height = rs.optInt("height", 360),
                maxBounces = rs.optInt("maxBounces", 2),
                shadowsEnabled = rs.optBoolean("shadowsEnabled", true),
                skyTopColor = if (rs.has("skyTopColor")) jsonToVec3(rs.getJSONArray("skyTopColor")) else Vec3(0.14f, 0.18f, 0.28f),
                skyBottomColor = if (rs.has("skyBottomColor")) jsonToVec3(rs.getJSONArray("skyBottomColor")) else Vec3(0.06f, 0.07f, 0.10f),
                ambientStrength = rs.optDouble("ambientStrength", 0.22).toFloat(),
                softShadows = rs.optBoolean("softShadows", true),
                shadowSamples = rs.optInt("shadowSamples", 8),
                lightSize = rs.optDouble("lightSize", 0.6).toFloat(),
                reflectionsEnabled = rs.optBoolean("reflectionsEnabled", true),
                transparentBackground = rs.optBoolean("transparentBackground", false)
            )
        }

        val objsArr = root.optJSONArray("objects") ?: JSONArray()
        for (i in 0 until objsArr.length()) {
            scene.objects.add(jsonToObject(objsArr.getJSONObject(i)))
        }
        if (scene.activeObjectId == null && scene.objects.isNotEmpty()) {
            scene.activeObjectId = scene.objects.first().id
        }
        return scene
    }

    fun saveToFile(scene: Scene, file: File) {
        file.parentFile?.mkdirs()
        file.writeText(serialize(scene), Charsets.UTF_8)
    }

    fun loadFromFile(file: File): Scene = deserialize(file.readText(Charsets.UTF_8))

    private fun objectToJson(obj: SceneObject): JSONObject {
        val j = JSONObject()
        j.put("id", obj.id)
        j.put("name", obj.name)
        j.put("type", obj.type.name)
        j.put("parentId", obj.parentId ?: JSONObject.NULL)
        j.put("visible", obj.visible)
        j.put("position", vec3ToJson(obj.position))
        j.put("rotation", vec3ToJson(obj.rotation))
        j.put("scale", vec3ToJson(obj.scale))
        j.put("lightType", obj.lightType.name)
        j.put("lightColor", vec3ToJson(obj.lightColor))
        j.put("lightIntensity", obj.lightIntensity.toDouble())
        j.put("cameraFov", obj.cameraFov.toDouble())

        if (obj.type == SceneObjectType.MESH) {
            j.put("mesh", meshToJson(obj.mesh))
            j.put("material", materialToJson(obj.material))
            val mods = JSONArray()
            for (m in obj.modifiers) {
                val mj = JSONObject()
                mj.put("id", m.id)
                mj.put("type", m.type.name)
                mj.put("enabled", m.enabled)
                mj.put("mirrorX", m.mirrorX)
                mj.put("mirrorY", m.mirrorY)
                mj.put("mirrorZ", m.mirrorZ)
                mj.put("arrayCount", m.arrayCount)
                mj.put("arrayOffsetX", m.arrayOffsetX.toDouble())
                mj.put("arrayOffsetY", m.arrayOffsetY.toDouble())
                mj.put("arrayOffsetZ", m.arrayOffsetZ.toDouble())
                mj.put("arrayRotateY", m.arrayRotateY.toDouble())
                mj.put("subdivLevels", m.subdivLevels)
                mj.put("bevelWidth", m.bevelWidth.toDouble())
                mods.put(mj)
            }
            j.put("modifiers", mods)
        }

        val phys = JSONObject()
        phys.put("bodyType", obj.physics.bodyType.name)
        phys.put("mass", obj.physics.mass.toDouble())
        phys.put("restitution", obj.physics.restitution.toDouble())
        phys.put("friction", obj.physics.friction.toDouble())
        phys.put("useGravity", obj.physics.useGravity)
        j.put("physics", phys)

        val kfs = JSONArray()
        for ((_, kf) in obj.keyframes) {
            val kj = JSONObject()
            kj.put("frame", kf.frame)
            kj.put("position", vec3ToJson(kf.position))
            kj.put("rotation", vec3ToJson(kf.rotation))
            kj.put("scale", vec3ToJson(kf.scale))
            kfs.put(kj)
        }
        j.put("keyframes", kfs)
        return j
    }

    private fun jsonToObject(j: JSONObject): SceneObject {
        val type = runCatching { SceneObjectType.valueOf(j.optString("type", "MESH")) }.getOrDefault(SceneObjectType.MESH)
        val obj = SceneObject(
            id = j.optString("id", "obj"),
            name = j.optString("name", "Object"),
            type = type,
            parentId = if (j.isNull("parentId")) null else j.optString("parentId", "").ifEmpty { null },
            visible = j.optBoolean("visible", true),
            position = if (j.has("position")) jsonToVec3(j.getJSONArray("position")) else Vec3(),
            rotation = if (j.has("rotation")) jsonToVec3(j.getJSONArray("rotation")) else Vec3(),
            scale = if (j.has("scale")) jsonToVec3(j.getJSONArray("scale")) else Vec3(1f, 1f, 1f),
            lightType = runCatching { LightType.valueOf(j.optString("lightType", "POINT")) }.getOrDefault(LightType.POINT),
            lightColor = if (j.has("lightColor")) jsonToVec3(j.getJSONArray("lightColor")) else Vec3(1f, 0.96f, 0.9f),
            lightIntensity = j.optDouble("lightIntensity", 1.4).toFloat(),
            cameraFov = j.optDouble("cameraFov", 45.0).toFloat()
        )
        if (j.has("mesh")) obj.mesh = jsonToMesh(j.getJSONObject("mesh"))
        if (j.has("material")) obj.material = jsonToMaterial(j.getJSONObject("material"))
        val mods = j.optJSONArray("modifiers")
        if (mods != null) {
            for (i in 0 until mods.length()) {
                val mj = mods.getJSONObject(i)
                val mType = runCatching { ModifierType.valueOf(mj.optString("type", "MIRROR")) }.getOrDefault(ModifierType.MIRROR)
                obj.modifiers.add(
                    MeshModifier(
                        id = mj.optString("id", "m_$i"),
                        type = mType,
                        enabled = mj.optBoolean("enabled", true),
                        mirrorX = mj.optBoolean("mirrorX", true),
                        mirrorY = mj.optBoolean("mirrorY", false),
                        mirrorZ = mj.optBoolean("mirrorZ", false),
                        arrayCount = mj.optInt("arrayCount", 3),
                        arrayOffsetX = mj.optDouble("arrayOffsetX", 2.4).toFloat(),
                        arrayOffsetY = mj.optDouble("arrayOffsetY", 0.0).toFloat(),
                        arrayOffsetZ = mj.optDouble("arrayOffsetZ", 0.0).toFloat(),
                        arrayRotateY = mj.optDouble("arrayRotateY", 0.0).toFloat(),
                        subdivLevels = mj.optInt("subdivLevels", 1),
                        bevelWidth = mj.optDouble("bevelWidth", 0.14).toFloat()
                    )
                )
            }
        }
        if (j.has("physics")) {
            val pj = j.getJSONObject("physics")
            obj.physics = PhysicsBody(
                bodyType = runCatching { PhysicsBodyType.valueOf(pj.optString("bodyType", "NONE")) }.getOrDefault(PhysicsBodyType.NONE),
                mass = pj.optDouble("mass", 1.0).toFloat(),
                restitution = pj.optDouble("restitution", 0.45).toFloat(),
                friction = pj.optDouble("friction", 0.35).toFloat(),
                useGravity = pj.optBoolean("useGravity", true)
            )
        }
        val kfs = j.optJSONArray("keyframes")
        if (kfs != null) {
            for (i in 0 until kfs.length()) {
                val kj = kfs.getJSONObject(i)
                val f = kj.optInt("frame", 1)
                obj.keyframes[f] = Keyframe(
                    frame = f,
                    position = jsonToVec3(kj.getJSONArray("position")),
                    rotation = jsonToVec3(kj.getJSONArray("rotation")),
                    scale = jsonToVec3(kj.getJSONArray("scale"))
                )
            }
        }
        return obj
    }

    private fun meshToJson(mesh: EditableMesh): JSONObject {
        val j = JSONObject()
        val verts = JSONArray()
        for (v in mesh.vertices) {
            verts.put(v.x.toDouble()); verts.put(v.y.toDouble()); verts.put(v.z.toDouble())
        }
        val uvs = JSONArray()
        for (uv in mesh.uvs) {
            uvs.put(uv.x.toDouble()); uvs.put(uv.y.toDouble())
        }
        val faces = JSONArray()
        for (f in mesh.faces) {
            val fa = JSONArray()
            for (vi in f) fa.put(vi)
            faces.put(fa)
        }
        j.put("vertices", verts)
        j.put("uvs", uvs)
        j.put("faces", faces)
        return j
    }

    private fun jsonToMesh(j: JSONObject): EditableMesh {
        val verts = mutableListOf<Vec3>()
        val va = j.optJSONArray("vertices") ?: JSONArray()
        var i = 0
        while (i + 2 < va.length()) {
            verts.add(Vec3(va.getDouble(i).toFloat(), va.getDouble(i + 1).toFloat(), va.getDouble(i + 2).toFloat()))
            i += 3
        }
        val uvs = mutableListOf<Vec2>()
        val ua = j.optJSONArray("uvs") ?: JSONArray()
        var u = 0
        while (u + 1 < ua.length()) {
            uvs.add(Vec2(ua.getDouble(u).toFloat(), ua.getDouble(u + 1).toFloat()))
            u += 2
        }
        val faces = mutableListOf<MutableList<Int>>()
        val fa = j.optJSONArray("faces") ?: JSONArray()
        for (fi in 0 until fa.length()) {
            val sub = fa.getJSONArray(fi)
            val list = mutableListOf<Int>()
            for (k in 0 until sub.length()) list.add(sub.getInt(k))
            faces.add(list)
        }
        val mesh = EditableMesh(verts, faces, uvs)
        mesh.ensureUvs()
        return mesh
    }

    private fun materialToJson(mat: PbrMaterial): JSONObject {
        val j = JSONObject()
        j.put("name", mat.name)
        j.put("baseColor", vec3ToJson(mat.baseColor))
        j.put("secondaryColor", vec3ToJson(mat.secondaryColor))
        j.put("metallic", mat.metallic.toDouble())
        j.put("roughness", mat.roughness.toDouble())
        j.put("emissionColor", vec3ToJson(mat.emissionColor))
        j.put("emissionStrength", mat.emissionStrength.toDouble())
        j.put("alpha", mat.alpha.toDouble())
        j.put("textureType", mat.textureType.name)
        j.put("textureScale", mat.textureScale.toDouble())
        j.put("smoothShading", mat.smoothShading)
        val pngB64 = TextureIO.encodePngBase64(mat)
        if (pngB64 != null) j.put("imagePng", pngB64)

        val ng = JSONObject()
        val nodesArr = JSONArray()
        for (n in mat.nodeGraph.nodes) {
            val nj = JSONObject()
            nj.put("id", n.id)
            nj.put("type", n.type.name)
            nj.put("x", n.x.toDouble())
            nj.put("y", n.y.toDouble())
            nj.put("color", vec3ToJson(n.color))
            nj.put("colorB", vec3ToJson(n.colorB))
            nj.put("scalar", n.scalar.toDouble())
            nj.put("scale", n.scale.toDouble())
            nodesArr.put(nj)
        }
        val connArr = JSONArray()
        for (c in mat.nodeGraph.connections) {
            val cj = JSONObject()
            cj.put("fromNodeId", c.fromNodeId)
            cj.put("fromSocket", c.fromSocket)
            cj.put("toNodeId", c.toNodeId)
            cj.put("toSocket", c.toSocket)
            connArr.put(cj)
        }
        ng.put("nodes", nodesArr)
        ng.put("connections", connArr)
        j.put("nodeGraph", ng)
        return j
    }

    private fun jsonToMaterial(j: JSONObject): PbrMaterial {
        val ng = MaterialNodeGraph()
        if (j.has("nodeGraph")) {
            val ngObj = j.getJSONObject("nodeGraph")
            val na = ngObj.optJSONArray("nodes") ?: JSONArray()
            for (i in 0 until na.length()) {
                val nj = na.getJSONObject(i)
                val nt = runCatching { ShaderNodeType.valueOf(nj.optString("type", "COLOR_RGB")) }.getOrDefault(ShaderNodeType.COLOR_RGB)
                ng.nodes.add(
                    ShaderNode(
                        id = nj.optString("id", "n_$i"),
                        type = nt,
                        x = nj.optDouble("x", 80.0).toFloat(),
                        y = nj.optDouble("y", 100.0).toFloat(),
                        color = if (nj.has("color")) jsonToVec3(nj.getJSONArray("color")) else Vec3(0.8f, 0.8f, 0.8f),
                        colorB = if (nj.has("colorB")) jsonToVec3(nj.getJSONArray("colorB")) else Vec3(0.2f, 0.2f, 0.2f),
                        scalar = nj.optDouble("scalar", 0.5).toFloat(),
                        scale = nj.optDouble("scale", 4.0).toFloat()
                    )
                )
            }
            val ca = ngObj.optJSONArray("connections") ?: JSONArray()
            for (i in 0 until ca.length()) {
                val cj = ca.getJSONObject(i)
                ng.connections.add(
                    NodeConnection(
                        fromNodeId = cj.optString("fromNodeId", ""),
                        fromSocket = cj.optInt("fromSocket", 0),
                        toNodeId = cj.optString("toNodeId", ""),
                        toSocket = cj.optInt("toSocket", 0)
                    )
                )
            }
        }
        val finalGraph = if (ng.nodes.isEmpty()) MaterialNodeGraph.createDefault() else ng
        return PbrMaterial(
            name = j.optString("name", "Material"),
            baseColor = if (j.has("baseColor")) jsonToVec3(j.getJSONArray("baseColor")) else Vec3(0.76f, 0.79f, 0.85f),
            secondaryColor = if (j.has("secondaryColor")) jsonToVec3(j.getJSONArray("secondaryColor")) else Vec3(0.24f, 0.27f, 0.34f),
            metallic = j.optDouble("metallic", 0.08).toFloat(),
            roughness = j.optDouble("roughness", 0.45).toFloat(),
            emissionColor = if (j.has("emissionColor")) jsonToVec3(j.getJSONArray("emissionColor")) else Vec3(),
            emissionStrength = j.optDouble("emissionStrength", 0.0).toFloat(),
            alpha = j.optDouble("alpha", 1.0).toFloat(),
            textureType = runCatching { ProceduralTextureType.valueOf(j.optString("textureType", "NONE")) }.getOrDefault(ProceduralTextureType.NONE),
            textureScale = j.optDouble("textureScale", 4.0).toFloat(),
            smoothShading = j.optBoolean("smoothShading", false),
            nodeGraph = finalGraph
        ).also { TextureIO.decodePngBase64Into(it, j.optString("imagePng", "")) }
    }

    private fun vec3ToJson(v: Vec3): JSONArray = JSONArray().apply {
        put(v.x.toDouble()); put(v.y.toDouble()); put(v.z.toDouble())
    }

    private fun jsonToVec3(a: JSONArray): Vec3 = Vec3(
        a.optDouble(0, 0.0).toFloat(),
        a.optDouble(1, 0.0).toFloat(),
        a.optDouble(2, 0.0).toFloat()
    )
}
