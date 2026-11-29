package com.blendx3d.studio.engine

import com.blendx3d.studio.animation.AnimationEngine
import com.blendx3d.studio.animation.Keyframe
import com.blendx3d.studio.material.PbrMaterial
import com.blendx3d.studio.mesh.EditSelectionMode
import com.blendx3d.studio.mesh.EditableMesh
import com.blendx3d.studio.mesh.MeshModifier
import com.blendx3d.studio.mesh.ModifierStack
import com.blendx3d.studio.mesh.PrimitiveFactory
import com.blendx3d.studio.mesh.PrimitiveType
import com.blendx3d.studio.mesh.RenderMeshBuffers
import com.blendx3d.studio.mesh.SculptSettings
import com.blendx3d.studio.physics.PhysicsBody
import java.util.UUID

enum class SceneObjectType(val displayName: String) {
    MESH("Mesh"),
    LIGHT("Light"),
    CAMERA("Camera"),
    EMPTY("Empty")
}

enum class LightType(val displayName: String) {
    POINT("Point"),
    DIRECTIONAL("Sun"),
    SPOT("Spot")
}

enum class WorkspaceMode(val displayName: String) {
    OBJECT("Object"),
    EDIT("Edit"),
    SCULPT("Sculpt")
}

enum class StudioTool(val displayName: String) {
    SELECT("Select"),
    CURSOR("Cursor"),
    MOVE("Move"),
    ROTATE("Rotate"),
    SCALE("Scale")
}

enum class GizmoAxis {
    NONE, X, Y, Z, ALL
}

enum class ShadingMode(val displayName: String) {
    SOLID("Solid"),
    MATERIAL("Material PBR"),
    WIREFRAME("Wireframe")
}

data class RenderSettings(
    var width: Int = 640,
    var height: Int = 360,
    var maxBounces: Int = 2,
    var shadowsEnabled: Boolean = true,
    var skyTopColor: Vec3 = Vec3(0.14f, 0.18f, 0.28f),
    var skyBottomColor: Vec3 = Vec3(0.06f, 0.07f, 0.10f),
    var ambientStrength: Float = 0.22f,
    var softShadows: Boolean = true,
    var shadowSamples: Int = 8,
    var lightSize: Float = 0.6f,
    var reflectionsEnabled: Boolean = true,
    var transparentBackground: Boolean = false
) {
    fun deepCopy(): RenderSettings = copy(
        skyTopColor = skyTopColor.copyVec(),
        skyBottomColor = skyBottomColor.copyVec()
    )
}

class SceneObject(
    val id: String = UUID.randomUUID().toString().substring(0, 8),
    var name: String,
    val type: SceneObjectType,
    var parentId: String? = null,
    var visible: Boolean = true,
    var position: Vec3 = Vec3(),
    var rotation: Vec3 = Vec3(),
    var scale: Vec3 = Vec3(1f, 1f, 1f),
    var mesh: EditableMesh = EditableMesh(),
    var material: PbrMaterial = PbrMaterial(),
    val modifiers: MutableList<MeshModifier> = mutableListOf(),
    var physics: PhysicsBody = PhysicsBody(),
    val keyframes: MutableMap<Int, Keyframe> = mutableMapOf(),
    var lightType: LightType = LightType.POINT,
    var lightColor: Vec3 = Vec3(1f, 0.96f, 0.90f),
    var lightIntensity: Float = 1.4f,
    var cameraFov: Float = 45f
) {
    @Transient
    private var cachedEvaluatedMesh: EditableMesh? = null

    @Transient
    private var cachedBuffers: RenderMeshBuffers? = null

    @Transient
    private var cachedSmoothFlag: Boolean = false

    fun invalidateMesh() {
        cachedEvaluatedMesh = null
        cachedBuffers = null
    }

    fun getEvaluatedMesh(): EditableMesh {
        val existing = cachedEvaluatedMesh
        if (existing != null) return existing
        val evaluated = if (modifiers.any { it.enabled }) {
            ModifierStack.evaluate(mesh, modifiers)
        } else {
            mesh
        }
        cachedEvaluatedMesh = evaluated
        return evaluated
    }

    fun getRenderBuffers(): RenderMeshBuffers {
        val existing = cachedBuffers
        if (existing != null && cachedSmoothFlag == material.smoothShading) return existing
        val evalMesh = getEvaluatedMesh()
        val built = evalMesh.buildRenderData(material.smoothShading)
        cachedBuffers = built
        cachedSmoothFlag = material.smoothShading
        return built
    }

    fun localMatrix(): FloatArray = Math3D.composeMatrix(position, rotation, scale)

    fun deepCopy(): SceneObject {
        val copy = SceneObject(
            id = id,
            name = name,
            type = type,
            parentId = parentId,
            visible = visible,
            position = position.copyVec(),
            rotation = rotation.copyVec(),
            scale = scale.copyVec(),
            mesh = mesh.deepCopy(),
            material = material.deepCopy(),
            modifiers = modifiers.map { it.deepCopy() }.toMutableList(),
            physics = physics.deepCopy(),
            keyframes = keyframes.mapValues { it.value.deepCopy() }.toMutableMap(),
            lightType = lightType,
            lightColor = lightColor.copyVec(),
            lightIntensity = lightIntensity,
            cameraFov = cameraFov
        )
        return copy
    }
}

class Scene {
    val objects: MutableList<SceneObject> = mutableListOf()
    var activeObjectId: String? = null
    var activeCameraId: String? = null
    var useSceneCamera: Boolean = false
    var cursor3D: Vec3 = Vec3()
    var currentFrame: Int = 1
    var startFrame: Int = 1
    var endFrame: Int = 120
    var fps: Int = 24
    var workspaceMode: WorkspaceMode = WorkspaceMode.OBJECT
    var editSelectionMode: EditSelectionMode = EditSelectionMode.FACE
    var activeTool: StudioTool = StudioTool.SELECT
    var shadingMode: ShadingMode = ShadingMode.MATERIAL
    var sculptSettings: SculptSettings = SculptSettings()
    var renderSettings: RenderSettings = RenderSettings()
    var showGrid: Boolean = true
    var showWireOverlay: Boolean = false
    var projectName: String = "Untitled"

    fun activeObject(): SceneObject? = objects.find { it.id == activeObjectId }

    fun findById(id: String?): SceneObject? = if (id == null) null else objects.find { it.id == id }

    fun worldMatrix(obj: SceneObject): FloatArray {
        val chain = ArrayList<SceneObject>()
        var curr: SceneObject? = obj
        var guard = 0
        while (curr != null && guard < 32) {
            chain.add(curr)
            curr = findById(curr.parentId)
            guard++
        }
        var mat = Math3D.identityMat4()
        for (i in chain.indices.reversed()) {
            mat = Math3D.multiplyMat4(mat, chain[i].localMatrix())
        }
        return mat
    }

    fun worldPosition(obj: SceneObject): Vec3 = Math3D.transformPoint(worldMatrix(obj), Vec3())

    fun isDescendant(candidateId: String, potentialAncestorId: String): Boolean {
        var curr = findById(candidateId)
        var guard = 0
        while (curr != null && guard < 32) {
            if (curr.parentId == potentialAncestorId) return true
            curr = findById(curr.parentId)
            guard++
        }
        return false
    }

    fun setParent(childId: String, newParentId: String?): Boolean {
        if (childId == newParentId) return false
        val child = findById(childId) ?: return false
        if (newParentId != null && isDescendant(newParentId, childId)) return false
        child.parentId = newParentId
        return true
    }

    fun addPrimitive(type: PrimitiveType): SceneObject {
        val count = objects.count { it.name.startsWith(type.displayName) }
        val name = if (count == 0) type.displayName else "${type.displayName}.${count.toString().padStart(3, '0')}"
        val obj = SceneObject(
            name = name,
            type = SceneObjectType.MESH,
            position = cursor3D.copyVec(),
            mesh = PrimitiveFactory.create(type),
            material = PbrMaterial.presetClay().apply {
                this.name = "${name}Mat"
                smoothShading = (type == PrimitiveType.SPHERE || type == PrimitiveType.TORUS || type == PrimitiveType.CYLINDER)
            }
        )
        objects.add(obj)
        activeObjectId = obj.id
        return obj
    }

    fun addLight(lightType: LightType): SceneObject {
        val count = objects.count { it.type == SceneObjectType.LIGHT }
        val name = "${lightType.displayName}Light${if (count == 0) "" else ".${count}"}"
        val obj = SceneObject(
            name = name,
            type = SceneObjectType.LIGHT,
            position = Vec3(3.5f, 4.5f, 3.5f),
            lightType = lightType,
            lightColor = Vec3(1f, 0.96f, 0.90f),
            lightIntensity = 1.5f
        )
        objects.add(obj)
        activeObjectId = obj.id
        return obj
    }

    fun addCamera(): SceneObject {
        val count = objects.count { it.type == SceneObjectType.CAMERA }
        val name = if (count == 0) "Camera" else "Camera.$count"
        val obj = SceneObject(
            name = name,
            type = SceneObjectType.CAMERA,
            position = Vec3(5.0f, 3.8f, 6.2f),
            rotation = Vec3(-22f, 38f, 0f),
            cameraFov = 45f
        )
        objects.add(obj)
        activeObjectId = obj.id
        if (activeCameraId == null) activeCameraId = obj.id
        return obj
    }

    fun addEmpty(): SceneObject {
        val count = objects.count { it.type == SceneObjectType.EMPTY }
        val name = if (count == 0) "Empty" else "Empty.$count"
        val obj = SceneObject(
            name = name,
            type = SceneObjectType.EMPTY,
            position = cursor3D.copyVec()
        )
        objects.add(obj)
        activeObjectId = obj.id
        return obj
    }

    fun duplicateActive(): SceneObject? {
        val src = activeObject() ?: return null
        val dup = src.deepCopy()
        val fresh = SceneObject(
            name = "${src.name}.Copy",
            type = dup.type,
            parentId = dup.parentId,
            visible = dup.visible,
            position = dup.position + Vec3(1.2f, 0f, 0f),
            rotation = dup.rotation,
            scale = dup.scale,
            mesh = dup.mesh,
            material = dup.material,
            modifiers = dup.modifiers,
            physics = dup.physics,
            keyframes = dup.keyframes,
            lightType = dup.lightType,
            lightColor = dup.lightColor,
            lightIntensity = dup.lightIntensity,
            cameraFov = dup.cameraFov
        )
        objects.add(fresh)
        activeObjectId = fresh.id
        return fresh
    }

    fun deleteObject(id: String): Boolean {
        val removed = objects.removeAll { it.id == id }
        if (removed) {
            for (obj in objects) {
                if (obj.parentId == id) obj.parentId = null
            }
            if (activeObjectId == id) activeObjectId = objects.firstOrNull()?.id
            if (activeCameraId == id) activeCameraId = objects.firstOrNull { it.type == SceneObjectType.CAMERA }?.id
        }
        return removed
    }

    fun applyAnimationAtFrame(frame: Int) {
        currentFrame = frame.coerceIn(startFrame, endFrame)
        for (obj in objects) {
            val res = AnimationEngine.evaluateTransform(obj.keyframes, currentFrame)
            if (res != null) {
                obj.position.setFrom(res.first)
                obj.rotation.setFrom(res.second)
                obj.scale.setFrom(res.third)
            }
        }
    }

    fun totalVertexCount(): Int = objects
        .filter { it.visible && it.type == SceneObjectType.MESH }
        .sumOf { it.getEvaluatedMesh().vertices.size }

    fun totalFaceCount(): Int = objects
        .filter { it.visible && it.type == SceneObjectType.MESH }
        .sumOf { it.getEvaluatedMesh().faces.size }

    fun deepCopy(): Scene {
        val copy = Scene()
        copy.objects.addAll(objects.map { it.deepCopy() })
        copy.activeObjectId = activeObjectId
        copy.activeCameraId = activeCameraId
        copy.useSceneCamera = useSceneCamera
        copy.cursor3D = cursor3D.copyVec()
        copy.currentFrame = currentFrame
        copy.startFrame = startFrame
        copy.endFrame = endFrame
        copy.fps = fps
        copy.workspaceMode = workspaceMode
        copy.editSelectionMode = editSelectionMode
        copy.activeTool = activeTool
        copy.shadingMode = shadingMode
        copy.sculptSettings = sculptSettings.copy()
        copy.renderSettings = renderSettings.deepCopy()
        copy.showGrid = showGrid
        copy.showWireOverlay = showWireOverlay
        copy.projectName = projectName
        return copy
    }

    fun copyFrom(other: Scene) {
        objects.clear()
        objects.addAll(other.objects.map { it.deepCopy() })
        activeObjectId = other.activeObjectId
        activeCameraId = other.activeCameraId
        useSceneCamera = other.useSceneCamera
        cursor3D = other.cursor3D.copyVec()
        currentFrame = other.currentFrame
        startFrame = other.startFrame
        endFrame = other.endFrame
        fps = other.fps
        workspaceMode = other.workspaceMode
        editSelectionMode = other.editSelectionMode
        activeTool = other.activeTool
        shadingMode = other.shadingMode
        sculptSettings = other.sculptSettings.copy()
        renderSettings = other.renderSettings.deepCopy()
        showGrid = other.showGrid
        showWireOverlay = other.showWireOverlay
        projectName = other.projectName
    }

    companion object {
        fun createDefault(): Scene {
            val scene = Scene()
            val cube = SceneObject(
                name = "Cube",
                type = SceneObjectType.MESH,
                position = Vec3(0f, 1f, 0f),
                mesh = PrimitiveFactory.createCube(2f),
                material = PbrMaterial.presetClay().apply { name = "CubeMat" }
            )
            val keyLight = SceneObject(
                name = "SunLight",
                type = SceneObjectType.LIGHT,
                position = Vec3(4.5f, 6.0f, 4.0f),
                lightType = LightType.DIRECTIONAL,
                lightColor = Vec3(1.0f, 0.97f, 0.92f),
                lightIntensity = 1.45f
            )
            val fillLight = SceneObject(
                name = "RimLight",
                type = SceneObjectType.LIGHT,
                position = Vec3(-4.0f, 3.0f, -3.5f),
                lightType = LightType.POINT,
                lightColor = Vec3(0.55f, 0.72f, 1.0f),
                lightIntensity = 0.95f
            )
            val camera = SceneObject(
                name = "Camera",
                type = SceneObjectType.CAMERA,
                position = Vec3(5.2f, 3.8f, 6.2f),
                rotation = Vec3(-22f, 38f, 0f),
                cameraFov = 45f
            )
            scene.objects.add(cube)
            scene.objects.add(keyLight)
            scene.objects.add(fillLight)
            scene.objects.add(camera)
            scene.activeObjectId = cube.id
            scene.activeCameraId = camera.id
            return scene
        }
    }
}
