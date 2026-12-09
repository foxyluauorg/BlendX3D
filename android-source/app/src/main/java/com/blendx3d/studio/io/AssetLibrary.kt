package com.blendx3d.studio.io

import android.content.Context
import com.blendx3d.studio.engine.Scene
import com.blendx3d.studio.engine.SceneObject
import com.blendx3d.studio.engine.SceneObjectType
import java.io.File

/** Reusable models (.bx3d with a single object) and textures (.png) stored inside the app. */
object AssetLibrary {
    private fun modelDir(context: Context): File = File(context.filesDir, "assets/models").apply { mkdirs() }
    private fun textureDir(context: Context): File = File(context.filesDir, "assets/textures").apply { mkdirs() }

    fun listModels(context: Context): List<File> =
        (modelDir(context).listFiles { f -> f.name.endsWith(BlendX3DFormat.EXTENSION) } ?: emptyArray()).sortedBy { it.name.lowercase() }

    fun listTextures(context: Context): List<File> =
        (textureDir(context).listFiles { f -> f.name.endsWith(".png") } ?: emptyArray()).sortedBy { it.name.lowercase() }

    fun addModel(context: Context, obj: SceneObject, name: String): File {
        val holder = Scene()
        val copy = obj.deepCopy()
        copy.parentId = null
        holder.objects.add(copy)
        holder.activeObjectId = copy.id
        holder.projectName = name
        val file = File(modelDir(context), PublicStorage.safeName(name) + BlendX3DFormat.EXTENSION)
        VersionStore.atomicSave(holder, file)
        return file
    }

    /** Creates a fresh, independent object in [scene] from the stored asset. */
    fun insertModel(file: File, scene: Scene): SceneObject? {
        val loaded = BlendX3DFormat.loadFromFile(file)
        val src = loaded.objects.firstOrNull() ?: return null
        val fresh = SceneObject(
            name = src.name,
            type = src.type,
            position = if (src.type == SceneObjectType.CAMERA || src.type == SceneObjectType.LIGHT) src.position else scene.cursor3D.copyVec(),
            rotation = src.rotation,
            scale = src.scale,
            mesh = src.mesh,
            material = src.material,
            modifiers = src.modifiers,
            physics = src.physics,
            lightType = src.lightType,
            lightColor = src.lightColor,
            lightIntensity = src.lightIntensity,
            cameraFov = src.cameraFov
        )
        scene.objects.add(fresh)
        scene.activeObjectId = fresh.id
        return fresh
    }

    fun addTexture(context: Context, name: String, png: ByteArray): File {
        val file = File(textureDir(context), PublicStorage.safeName(name).removeSuffix(".png") + ".png")
        file.writeBytes(png)
        return file
    }
}
