package com.blendx3d.studio.ui

import android.app.Activity
import android.app.AlertDialog
import android.graphics.Bitmap
import android.graphics.Color
import android.text.InputType
import android.view.Gravity
import android.widget.CheckBox
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.TextView
import com.blendx3d.studio.engine.HistoryManager
import com.blendx3d.studio.engine.LightType
import com.blendx3d.studio.engine.Scene
import com.blendx3d.studio.engine.SceneObject
import com.blendx3d.studio.engine.SceneObjectType
import com.blendx3d.studio.engine.Vec3
import com.blendx3d.studio.io.BlendX3DFormat
import com.blendx3d.studio.io.MeshFileFormat
import com.blendx3d.studio.io.MeshFormatIO
import com.blendx3d.studio.material.PbrMaterial
import com.blendx3d.studio.material.ProceduralTextureType
import com.blendx3d.studio.material.ShaderNode
import com.blendx3d.studio.material.ShaderNodeType
import com.blendx3d.studio.mesh.MeshModifier
import com.blendx3d.studio.mesh.ModifierStack
import com.blendx3d.studio.mesh.ModifierType
import com.blendx3d.studio.mesh.PrimitiveType
import com.blendx3d.studio.mesh.SculptBrushType
import com.blendx3d.studio.physics.PhysicsBodyType
import com.blendx3d.studio.physics.PhysicsEngine
import com.blendx3d.studio.render.RaytraceRenderer
import com.blendx3d.studio.render.StudioRenderer
import java.io.File
import java.io.FileOutputStream
import java.util.Locale
import java.util.UUID

object StudioDialogs {

    fun showAddObjectDialog(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        history: HistoryManager,
        onDone: (String) -> Unit
    ) {
        val scroll = ScrollView(activity)
        val col = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        var dialog: AlertDialog? = null

        col.addView(UiKit.label(activity, "Mesh Primitives", 12f, true, UiKit.ACCENT_ORANGE))
        for (prim in PrimitiveType.values()) {
            col.addView(UiKit.button(activity, "+ ${prim.displayName}", UiKit.BG_CARD, 8, 12f) {
                val name = synchronized(sceneLock) {
                    history.record("Add ${prim.displayName}", scene)
                    scene.addPrimitive(prim).name
                }
                dialog?.dismiss()
                onDone("Added $name")
            }, LinearLayout.LayoutParams(-1, -2).apply { setMargins(0, UiKit.dp(activity, 4), 0, 0) })
        }

        col.addView(UiKit.label(activity, "Lights, Camera & Empty", 12f, true, UiKit.ACCENT_ORANGE).apply {
            setPadding(0, UiKit.dp(activity, 10), 0, 0)
        })
        for (lt in LightType.values()) {
            col.addView(UiKit.button(activity, "☀ ${lt.displayName} Light", UiKit.BG_CARD, 8, 12f) {
                val name = synchronized(sceneLock) {
                    history.record("Add ${lt.displayName} Light", scene)
                    scene.addLight(lt).name
                }
                dialog?.dismiss()
                onDone("Added $name")
            }, LinearLayout.LayoutParams(-1, -2).apply { setMargins(0, UiKit.dp(activity, 4), 0, 0) })
        }
        col.addView(UiKit.button(activity, "🎥 Camera", UiKit.BG_CARD, 8, 12f) {
            val name = synchronized(sceneLock) {
                history.record("Add Camera", scene)
                scene.addCamera().name
            }
            dialog?.dismiss()
            onDone("Added $name")
        }, LinearLayout.LayoutParams(-1, -2).apply { setMargins(0, UiKit.dp(activity, 4), 0, 0) })

        col.addView(UiKit.button(activity, "⊹ Empty", UiKit.BG_CARD, 8, 12f) {
            val name = synchronized(sceneLock) {
                history.record("Add Empty", scene)
                scene.addEmpty().name
            }
            dialog?.dismiss()
            onDone("Added $name")
        }, LinearLayout.LayoutParams(-1, -2).apply { setMargins(0, UiKit.dp(activity, 4), 0, 0) })

        scroll.addView(col)
        dialog = UiKit.darkDialog(activity, "Add to Scene", scroll)
        dialog.show()
    }

    fun showOutlinerDialog(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        history: HistoryManager,
        onDone: (String) -> Unit
    ) {
        val root = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        val scroll = ScrollView(activity)
        val listCol = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        var dialog: AlertDialog? = null

        fun rebuildTree() {
            listCol.removeAllViews()
            val snapshot = synchronized(sceneLock) { scene.objects.toList() }
            val activeId = synchronized(sceneLock) { scene.activeObjectId }

            fun addBranch(parentId: String?, depth: Int) {
                val children = snapshot.filter { it.parentId == parentId }
                for (obj in children) {
                    val row = LinearLayout(activity).apply {
                        orientation = LinearLayout.HORIZONTAL
                        gravity = Gravity.CENTER_VERTICAL
                        setPadding(UiKit.dp(activity, 6 + depth * 16), UiKit.dp(activity, 4), UiKit.dp(activity, 6), UiKit.dp(activity, 4))
                        background = UiKit.rounded(
                            activity,
                            if (obj.id == activeId) Color.rgb(66, 44, 28) else UiKit.BG_CARD,
                            8
                        )
                    }
                    val icon = when (obj.type) {
                        SceneObjectType.MESH -> "◆"
                        SceneObjectType.LIGHT -> "☀"
                        SceneObjectType.CAMERA -> "🎥"
                        SceneObjectType.EMPTY -> "⊹"
                    }
                    val title = UiKit.label(
                        activity,
                        "$icon ${obj.name}",
                        12f,
                        obj.id == activeId,
                        if (obj.visible) UiKit.TEXT_PRIMARY else UiKit.TEXT_MUTED
                    ).apply {
                        setOnClickListener {
                            synchronized(sceneLock) { scene.activeObjectId = obj.id }
                            rebuildTree()
                            onDone("Selected ${obj.name}")
                        }
                    }
                    row.addView(title, LinearLayout.LayoutParams(0, -2, 1f))

                    row.addView(UiKit.button(activity, if (obj.visible) "👁" else "—", UiKit.BG_BTN, 6, 11f) {
                        synchronized(sceneLock) {
                            history.record("Toggle Visibility", scene)
                            scene.findById(obj.id)?.let { it.visible = !it.visible }
                        }
                        rebuildTree()
                        onDone("Toggled ${obj.name}")
                    }, LinearLayout.LayoutParams(UiKit.dp(activity, 34), -2).apply { leftMargin = UiKit.dp(activity, 4) })

                    row.addView(UiKit.button(activity, "Parent", UiKit.BG_BTN, 6, 10f) {
                        showParentPicker(activity, scene, sceneLock, history, obj.id) {
                            rebuildTree()
                            onDone(it)
                        }
                    }, LinearLayout.LayoutParams(-2, -2).apply { leftMargin = UiKit.dp(activity, 4) })

                    row.addView(UiKit.button(activity, "✕", UiKit.ACCENT_RED, 6, 10f) {
                        synchronized(sceneLock) {
                            history.record("Delete ${obj.name}", scene)
                            scene.deleteObject(obj.id)
                        }
                        rebuildTree()
                        onDone("Deleted ${obj.name}")
                    }, LinearLayout.LayoutParams(UiKit.dp(activity, 32), -2).apply { leftMargin = UiKit.dp(activity, 4) })

                    listCol.addView(row, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = UiKit.dp(activity, 4) })
                    addBranch(obj.id, depth + 1)
                }
            }
            addBranch(null, 0)
        }

        rebuildTree()
        scroll.addView(listCol)
        root.addView(scroll, LinearLayout.LayoutParams(-1, UiKit.dp(activity, 240)))

        val actions = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, UiKit.dp(activity, 8), 0, 0)
        }
        actions.addView(UiKit.button(activity, "Rename", UiKit.BG_BTN, 8, 11f) {
            val active = synchronized(sceneLock) { scene.activeObject() } ?: return@button
            val input = EditText(activity).apply {
                setText(active.name)
                setTextColor(Color.WHITE)
            }
            AlertDialog.Builder(activity)
                .setTitle("Rename Object")
                .setView(input)
                .setPositiveButton("OK") { _, _ ->
                    val newName = input.text.toString().trim()
                    if (newName.isNotEmpty()) {
                        synchronized(sceneLock) {
                            history.record("Rename Object", scene)
                            scene.findById(active.id)?.name = newName
                        }
                        rebuildTree()
                        onDone("Renamed to $newName")
                    }
                }
                .setNegativeButton("Cancel", null)
                .show()
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { rightMargin = UiKit.dp(activity, 4) })

        actions.addView(UiKit.button(activity, "Duplicate", UiKit.ACCENT_BLUE, 8, 11f) {
            val dupName = synchronized(sceneLock) {
                history.record("Duplicate Object", scene)
                scene.duplicateActive()?.name
            }
            if (dupName != null) {
                rebuildTree()
                onDone("Duplicated $dupName")
            }
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { rightMargin = UiKit.dp(activity, 4) })

        actions.addView(UiKit.button(activity, "Close", UiKit.ACCENT_ORANGE, 8, 11f) {
            dialog?.dismiss()
        }, LinearLayout.LayoutParams(0, -2, 1f))
        root.addView(actions)

        dialog = UiKit.darkDialog(activity, "Outliner & Hierarchy", root)
        dialog.show()
    }

    private fun showParentPicker(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        history: HistoryManager,
        childId: String,
        onDone: (String) -> Unit
    ) {
        val candidates = synchronized(sceneLock) {
            scene.objects.filter { it.id != childId && !scene.isDescendant(it.id, childId) }
        }
        val names = ArrayList<String>().apply {
            add("None (Clear Parent)")
            candidates.forEach { add(it.name) }
        }
        AlertDialog.Builder(activity)
            .setTitle("Set Parent")
            .setItems(names.toTypedArray()) { _, which ->
                synchronized(sceneLock) {
                    history.record("Set Parent", scene)
                    if (which == 0) {
                        scene.setParent(childId, null)
                    } else {
                        scene.setParent(childId, candidates[which - 1].id)
                    }
                }
                onDone("Hierarchy updated")
            }
            .show()
    }

    fun showPropertiesDialog(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        history: HistoryManager,
        onDone: (String) -> Unit
    ) {
        val obj = synchronized(sceneLock) { scene.activeObject() } ?: return
        val scroll = ScrollView(activity)
        val col = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        var dialog: AlertDialog? = null

        fun numInput(value: Float): EditText = EditText(activity).apply {
            setText(String.format(Locale.US, "%.2f", value))
            inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL or InputType.TYPE_NUMBER_FLAG_SIGNED
            setTextColor(Color.WHITE)
            setBackgroundColor(UiKit.BG_CARD)
            setPadding(UiKit.dp(activity, 6), UiKit.dp(activity, 4), UiKit.dp(activity, 6), UiKit.dp(activity, 4))
        }

        fun vecRow(title: String, v: Vec3): Triple<EditText, EditText, EditText> {
            col.addView(UiKit.label(activity, title, 12f, true, UiKit.ACCENT_ORANGE))
            val row = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
            val ex = numInput(v.x); val ey = numInput(v.y); val ez = numInput(v.z)
            row.addView(ex, LinearLayout.LayoutParams(0, -2, 1f).apply { rightMargin = UiKit.dp(activity, 4) })
            row.addView(ey, LinearLayout.LayoutParams(0, -2, 1f).apply { rightMargin = UiKit.dp(activity, 4) })
            row.addView(ez, LinearLayout.LayoutParams(0, -2, 1f))
            col.addView(row, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = UiKit.dp(activity, 6) })
            return Triple(ex, ey, ez)
        }

        val (px, py, pz) = vecRow("Position (X, Y, Z)", obj.position)
        val (rx, ry, rz) = vecRow("Rotation Deg (X, Y, Z)", obj.rotation)
        val (sx, sy, sz) = vecRow("Scale (X, Y, Z)", obj.scale)

        var smoothCb: CheckBox? = null
        if (obj.type == SceneObjectType.MESH) {
            smoothCb = CheckBox(activity).apply {
                text = "Smooth Shading"
                setTextColor(Color.WHITE)
                isChecked = obj.material.smoothShading
            }
            col.addView(smoothCb)
        }

        var lightIntensityInput: EditText? = null
        var chosenLightType = obj.lightType
        if (obj.type == SceneObjectType.LIGHT) {
            col.addView(UiKit.label(activity, "Light Intensity", 12f, true, UiKit.ACCENT_ORANGE))
            lightIntensityInput = numInput(obj.lightIntensity)
            col.addView(lightIntensityInput)
            val lRow = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
            for (lt in LightType.values()) {
                lRow.addView(UiKit.button(activity, lt.displayName, if (lt == chosenLightType) UiKit.ACCENT_ORANGE else UiKit.BG_BTN, 8, 11f) {
                    chosenLightType = lt
                }, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 6, 2, 6) })
            }
            col.addView(lRow)
        }

        var fovInput: EditText? = null
        if (obj.type == SceneObjectType.CAMERA) {
            col.addView(UiKit.label(activity, "Camera FOV (Degrees)", 12f, true, UiKit.ACCENT_ORANGE))
            fovInput = numInput(obj.cameraFov)
            col.addView(fovInput)
            col.addView(UiKit.button(activity, "Toggle Camera View", UiKit.ACCENT_BLUE, 8, 11f) {
                synchronized(sceneLock) {
                    scene.activeCameraId = obj.id
                    scene.useSceneCamera = !scene.useSceneCamera
                }
                dialog?.dismiss()
                onDone(if (scene.useSceneCamera) "Camera View active" else "User Perspective active")
            }, LinearLayout.LayoutParams(-1, -2).apply { topMargin = UiKit.dp(activity, 6) })
        }

        col.addView(UiKit.button(activity, "Apply Properties", UiKit.ACCENT_ORANGE, 8, 12f) {
            synchronized(sceneLock) {
                history.record("Edit Properties", scene)
                val target = scene.findById(obj.id)
                if (target != null) {
                    target.position = Vec3(
                        px.text.toString().toFloatOrNull() ?: target.position.x,
                        py.text.toString().toFloatOrNull() ?: target.position.y,
                        pz.text.toString().toFloatOrNull() ?: target.position.z
                    )
                    target.rotation = Vec3(
                        rx.text.toString().toFloatOrNull() ?: target.rotation.x,
                        ry.text.toString().toFloatOrNull() ?: target.rotation.y,
                        rz.text.toString().toFloatOrNull() ?: target.rotation.z
                    )
                    target.scale = Vec3(
                        (sx.text.toString().toFloatOrNull() ?: target.scale.x).coerceIn(0.05f, 50f),
                        (sy.text.toString().toFloatOrNull() ?: target.scale.y).coerceIn(0.05f, 50f),
                        (sz.text.toString().toFloatOrNull() ?: target.scale.z).coerceIn(0.05f, 50f)
                    )
                    smoothCb?.let {
                        target.material.smoothShading = it.isChecked
                        target.invalidateMesh()
                    }
                    lightIntensityInput?.let {
                        target.lightIntensity = (it.text.toString().toFloatOrNull() ?: target.lightIntensity).coerceIn(0f, 10f)
                        target.lightType = chosenLightType
                    }
                    fovInput?.let {
                        target.cameraFov = (it.text.toString().toFloatOrNull() ?: target.cameraFov).coerceIn(20f, 110f)
                    }
                }
            }
            dialog?.dismiss()
            onDone("Updated ${obj.name}")
        }, LinearLayout.LayoutParams(-1, -2).apply { topMargin = UiKit.dp(activity, 10) })

        scroll.addView(col)
        dialog = UiKit.darkDialog(activity, "Properties — ${obj.name}", scroll)
        dialog.show()
    }

    fun showMaterialEditorDialog(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        history: HistoryManager,
        onDone: (String) -> Unit
    ) {
        val obj = synchronized(sceneLock) { scene.activeObject() } ?: return
        if (obj.type != SceneObjectType.MESH) return
        val scroll = ScrollView(activity)
        val col = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        var dialog: AlertDialog? = null

        val preview = ImageView(activity).apply {
            scaleType = ImageView.ScaleType.FIT_XY
        }
        fun refreshPreview() {
            val bmp = synchronized(sceneLock) { obj.material.generateTextureBitmap(96) }
            preview.setImageBitmap(bmp)
        }
        refreshPreview()
        col.addView(preview, LinearLayout.LayoutParams(-1, UiKit.dp(activity, 72)).apply { bottomMargin = UiKit.dp(activity, 8) })

        col.addView(UiKit.label(activity, "Quick PBR Presets", 12f, true, UiKit.ACCENT_ORANGE))
        val presetRow = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        val presets = listOf(
            "Clay" to { PbrMaterial.presetClay() },
            "Gold" to { PbrMaterial.presetGold() },
            "Chrome" to { PbrMaterial.presetChrome() },
            "Neon" to { PbrMaterial.presetNeon() },
            "Checker" to { PbrMaterial.presetChecker() },
            "Brick" to { PbrMaterial.presetBrick() },
            "Wood" to { PbrMaterial.presetWood() }
        )
        for ((pName, factory) in presets) {
            presetRow.addView(UiKit.button(activity, pName, UiKit.BG_CARD, 6, 10f) {
                synchronized(sceneLock) {
                    history.record("Material Preset $pName", scene)
                    val m = factory()
                    m.smoothShading = obj.material.smoothShading
                    m.markTextureDirty()
                    obj.material = m
                }
                refreshPreview()
                onDone("Applied $pName material")
            }, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 4) })
        }
        col.addView(presetRow)

        col.addView(UiKit.sliderRow(activity, "Base Red", 0f, 1f, obj.material.baseColor.x) {
            synchronized(sceneLock) { obj.material.baseColor.x = it; obj.material.markTextureDirty() }
            refreshPreview()
        })
        col.addView(UiKit.sliderRow(activity, "Base Green", 0f, 1f, obj.material.baseColor.y) {
            synchronized(sceneLock) { obj.material.baseColor.y = it; obj.material.markTextureDirty() }
            refreshPreview()
        })
        col.addView(UiKit.sliderRow(activity, "Base Blue", 0f, 1f, obj.material.baseColor.z) {
            synchronized(sceneLock) { obj.material.baseColor.z = it; obj.material.markTextureDirty() }
            refreshPreview()
        })
        col.addView(UiKit.sliderRow(activity, "Metallic", 0f, 1f, obj.material.metallic) {
            synchronized(sceneLock) { obj.material.metallic = it }
        })
        col.addView(UiKit.sliderRow(activity, "Roughness", 0.05f, 1f, obj.material.roughness) {
            synchronized(sceneLock) { obj.material.roughness = it }
        })
        col.addView(UiKit.sliderRow(activity, "Emission", 0f, 2.5f, obj.material.emissionStrength) {
            synchronized(sceneLock) {
                obj.material.emissionStrength = it
                if (it > 0f && obj.material.emissionColor.lengthSq() < 0.01f) {
                    obj.material.emissionColor = obj.material.baseColor.copyVec()
                }
            }
        })
        col.addView(UiKit.sliderRow(activity, "Texture Scale", 1f, 16f, obj.material.textureScale) {
            synchronized(sceneLock) { obj.material.textureScale = it; obj.material.markTextureDirty() }
            refreshPreview()
        })

        col.addView(UiKit.label(activity, "Procedural Texture", 12f, true, UiKit.ACCENT_ORANGE))
        val texRow = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        for (tt in ProceduralTextureType.values()) {
            texRow.addView(UiKit.button(activity, tt.name.take(5), UiKit.BG_CARD, 6, 9f) {
                synchronized(sceneLock) {
                    obj.material.textureType = tt
                    obj.material.markTextureDirty()
                }
                refreshPreview()
            }, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 4) })
        }
        col.addView(texRow)

        val btnRow = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, UiKit.dp(activity, 8), 0, 0)
        }
        btnRow.addView(UiKit.button(activity, "Node Shader Editor", UiKit.ACCENT_BLUE, 8, 12f) {
            dialog?.dismiss()
            showNodeEditorDialog(activity, scene, sceneLock, history, onDone)
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { rightMargin = UiKit.dp(activity, 6) })

        btnRow.addView(UiKit.button(activity, "Done", UiKit.ACCENT_ORANGE, 8, 12f) {
            dialog?.dismiss()
            onDone("Material updated")
        }, LinearLayout.LayoutParams(0, -2, 1f))
        col.addView(btnRow)

        scroll.addView(col)
        dialog = UiKit.darkDialog(activity, "PBR Material & Texture Editor", scroll)
        dialog.show()
    }

    fun showNodeEditorDialog(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        history: HistoryManager,
        onDone: (String) -> Unit
    ) {
        val obj = synchronized(sceneLock) { scene.activeObject() } ?: return
        if (obj.type != SceneObjectType.MESH) return
        val graph = obj.material.nodeGraph
        val root = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        var dialog: AlertDialog? = null
        var selectedNode: ShaderNode? = null

        val infoText = UiKit.label(activity, "Tap output socket (yellow) then input socket (blue) to wire nodes.", 11f, false, UiKit.TEXT_MUTED)
        root.addView(infoText)

        lateinit var editorView: NodeEditorView
        editorView = NodeEditorView(
            activity,
            graph,
            onSelectionChanged = { node ->
                selectedNode = node
                infoText.text = if (node != null) "Selected: ${node.type.displayName} (drag to move)" else "Tap sockets to wire or tap node to edit"
            },
            onGraphChanged = {
                synchronized(sceneLock) { graph.compileToMaterial(obj.material) }
            }
        )
        root.addView(editorView, LinearLayout.LayoutParams(-1, UiKit.dp(activity, 240)).apply {
            topMargin = UiKit.dp(activity, 6)
            bottomMargin = UiKit.dp(activity, 6)
        })

        val toolbar = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        toolbar.addView(UiKit.button(activity, "+ Node", UiKit.BG_BTN, 8, 11f) {
            val addable = listOf(
                ShaderNodeType.COLOR_RGB,
                ShaderNodeType.VALUE,
                ShaderNodeType.TEX_CHECKER,
                ShaderNodeType.TEX_NOISE,
                ShaderNodeType.TEX_BRICK,
                ShaderNodeType.TEX_WOOD,
                ShaderNodeType.MIX_COLOR
            )
            AlertDialog.Builder(activity)
                .setTitle("Add Shader Node")
                .setItems(addable.map { it.displayName }.toTypedArray()) { _, which ->
                    val type = addable[which]
                    val node = ShaderNode(
                        id = "n_${UUID.randomUUID().toString().substring(0, 6)}",
                        type = type,
                        x = 120f + (graph.nodes.size * 24f) % 240f,
                        y = 80f + (graph.nodes.size * 22f) % 160f
                    )
                    graph.nodes.add(node)
                    editorView.invalidate()
                }
                .show()
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { rightMargin = UiKit.dp(activity, 4) })

        toolbar.addView(UiKit.button(activity, "Edit Node", UiKit.BG_BTN, 8, 11f) {
            val n = selectedNode ?: return@button
            val box = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
            box.addView(UiKit.sliderRow(activity, "Red", 0f, 1f, n.color.x) { n.color.x = it })
            box.addView(UiKit.sliderRow(activity, "Green", 0f, 1f, n.color.y) { n.color.y = it })
            box.addView(UiKit.sliderRow(activity, "Blue", 0f, 1f, n.color.z) { n.color.z = it })
            box.addView(UiKit.sliderRow(activity, "Value / Factor", 0f, 1f, n.scalar) { n.scalar = it })
            box.addView(UiKit.sliderRow(activity, "Scale", 1f, 16f, n.scale) { n.scale = it })
            UiKit.darkDialog(activity, "Node: ${n.type.displayName}", box).apply {
                setButton(AlertDialog.BUTTON_POSITIVE, "Apply") { _, _ ->
                    synchronized(sceneLock) { graph.compileToMaterial(obj.material) }
                    editorView.invalidate()
                }
                show()
            }
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { rightMargin = UiKit.dp(activity, 4) })

        toolbar.addView(UiKit.button(activity, "Delete", UiKit.ACCENT_RED, 8, 11f) {
            val n = selectedNode ?: return@button
            if (n.type != ShaderNodeType.PRINCIPLED_BSDF && n.type != ShaderNodeType.MATERIAL_OUTPUT) {
                graph.nodes.removeAll { it.id == n.id }
                graph.connections.removeAll { it.fromNodeId == n.id || it.toNodeId == n.id }
                selectedNode = null
                synchronized(sceneLock) { graph.compileToMaterial(obj.material) }
                editorView.invalidate()
            }
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { rightMargin = UiKit.dp(activity, 4) })

        toolbar.addView(UiKit.button(activity, "Compile", UiKit.ACCENT_ORANGE, 8, 11f) {
            synchronized(sceneLock) {
                history.record("Compile Shader Nodes", scene)
                graph.compileToMaterial(obj.material)
            }
            dialog?.dismiss()
            onDone("Shader node graph compiled")
        }, LinearLayout.LayoutParams(0, -2, 1f))
        root.addView(toolbar)

        dialog = UiKit.darkDialog(activity, "Node Material Editor — ${obj.name}", root)
        dialog.show()
    }

    fun showModifiersDialog(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        history: HistoryManager,
        onDone: (String) -> Unit
    ) {
        val obj = synchronized(sceneLock) { scene.activeObject() } ?: return
        if (obj.type != SceneObjectType.MESH) return
        val root = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        val listCol = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        val scroll = ScrollView(activity).apply { addView(listCol) }
        var dialog: AlertDialog? = null

        fun rebuild() {
            listCol.removeAllViews()
            if (obj.modifiers.isEmpty()) {
                listCol.addView(UiKit.label(activity, "No modifiers on ${obj.name}. Tap + Add Modifier below.", 12f, false, UiKit.TEXT_MUTED))
            }
            for (mod in obj.modifiers.toList()) {
                val card = LinearLayout(activity).apply {
                    orientation = LinearLayout.VERTICAL
                    setPadding(UiKit.dp(activity, 8), UiKit.dp(activity, 8), UiKit.dp(activity, 8), UiKit.dp(activity, 8))
                    background = UiKit.rounded(activity, UiKit.BG_CARD, 8)
                }
                val top = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
                top.addView(UiKit.label(activity, mod.type.displayName, 13f, true, UiKit.ACCENT_ORANGE), LinearLayout.LayoutParams(0, -2, 1f))
                top.addView(UiKit.button(activity, if (mod.enabled) "ON" else "OFF", if (mod.enabled) UiKit.ACCENT_GREEN else UiKit.BG_BTN, 6, 10f) {
                    synchronized(sceneLock) {
                        mod.enabled = !mod.enabled
                        obj.invalidateMesh()
                    }
                    rebuild()
                }, LinearLayout.LayoutParams(-2, -2).apply { rightMargin = UiKit.dp(activity, 4) })
                top.addView(UiKit.button(activity, "✕", UiKit.ACCENT_RED, 6, 10f) {
                    synchronized(sceneLock) {
                        history.record("Remove Modifier", scene)
                        obj.modifiers.remove(mod)
                        obj.invalidateMesh()
                    }
                    rebuild()
                }, LinearLayout.LayoutParams(-2, -2))
                card.addView(top)

                when (mod.type) {
                    ModifierType.MIRROR -> {
                        val row = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
                        row.addView(UiKit.button(activity, "X: ${if (mod.mirrorX) "ON" else "OFF"}", if (mod.mirrorX) UiKit.ACCENT_BLUE else UiKit.BG_BTN, 6, 10f) {
                            synchronized(sceneLock) { mod.mirrorX = !mod.mirrorX; obj.invalidateMesh() }; rebuild()
                        }, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 0) })
                        row.addView(UiKit.button(activity, "Y: ${if (mod.mirrorY) "ON" else "OFF"}", if (mod.mirrorY) UiKit.ACCENT_BLUE else UiKit.BG_BTN, 6, 10f) {
                            synchronized(sceneLock) { mod.mirrorY = !mod.mirrorY; obj.invalidateMesh() }; rebuild()
                        }, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 0) })
                        row.addView(UiKit.button(activity, "Z: ${if (mod.mirrorZ) "ON" else "OFF"}", if (mod.mirrorZ) UiKit.ACCENT_BLUE else UiKit.BG_BTN, 6, 10f) {
                            synchronized(sceneLock) { mod.mirrorZ = !mod.mirrorZ; obj.invalidateMesh() }; rebuild()
                        }, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 0) })
                        card.addView(row)
                    }
                    ModifierType.ARRAY -> {
                        card.addView(UiKit.sliderRow(activity, "Count", 1f, 10f, mod.arrayCount.toFloat()) {
                            synchronized(sceneLock) { mod.arrayCount = it.toInt().coerceIn(1, 10); obj.invalidateMesh() }
                        })
                        card.addView(UiKit.sliderRow(activity, "Offset X", -5f, 5f, mod.arrayOffsetX) {
                            synchronized(sceneLock) { mod.arrayOffsetX = it; obj.invalidateMesh() }
                        })
                    }
                    ModifierType.SUBDIVISION -> {
                        card.addView(UiKit.sliderRow(activity, "Levels", 1f, 3f, mod.subdivLevels.toFloat()) {
                            synchronized(sceneLock) { mod.subdivLevels = it.toInt().coerceIn(1, 3); obj.invalidateMesh() }
                        })
                    }
                    ModifierType.BEVEL -> {
                        card.addView(UiKit.sliderRow(activity, "Width", 0.04f, 0.35f, mod.bevelWidth) {
                            synchronized(sceneLock) { mod.bevelWidth = it; obj.invalidateMesh() }
                        })
                    }
                }
                listCol.addView(card, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = UiKit.dp(activity, 6) })
            }
        }

        rebuild()
        root.addView(scroll, LinearLayout.LayoutParams(-1, UiKit.dp(activity, 230)))

        val bar = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, UiKit.dp(activity, 8), 0, 0)
        }
        bar.addView(UiKit.button(activity, "+ Add Modifier", UiKit.ACCENT_BLUE, 8, 11f) {
            val types = ModifierType.values()
            AlertDialog.Builder(activity)
                .setTitle("Add Modifier")
                .setItems(types.map { it.displayName }.toTypedArray()) { _, which ->
                    synchronized(sceneLock) {
                        history.record("Add ${types[which].displayName}", scene)
                        obj.modifiers.add(MeshModifier(UUID.randomUUID().toString().substring(0, 6), types[which]))
                        obj.invalidateMesh()
                    }
                    rebuild()
                }
                .show()
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { rightMargin = UiKit.dp(activity, 4) })

        bar.addView(UiKit.button(activity, "Apply All", UiKit.ACCENT_GREEN, 8, 11f) {
            synchronized(sceneLock) {
                if (obj.modifiers.isNotEmpty()) {
                    history.record("Apply Modifiers", scene)
                    obj.mesh = ModifierStack.evaluate(obj.mesh, obj.modifiers)
                    obj.modifiers.clear()
                    obj.invalidateMesh()
                }
            }
            dialog?.dismiss()
            onDone("Modifiers baked into mesh")
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { rightMargin = UiKit.dp(activity, 4) })

        bar.addView(UiKit.button(activity, "Done", UiKit.ACCENT_ORANGE, 8, 11f) {
            dialog?.dismiss()
            onDone("Modifiers updated")
        }, LinearLayout.LayoutParams(0, -2, 1f))
        root.addView(bar)

        dialog = UiKit.darkDialog(activity, "Modifiers — ${obj.name}", root)
        dialog.show()
    }

    fun showSculptDialog(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        onDone: (String) -> Unit
    ) {
        val col = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        var dialog: AlertDialog? = null
        val settings = scene.sculptSettings

        col.addView(UiKit.label(activity, "Sculpt Brush", 12f, true, UiKit.ACCENT_ORANGE))
        val row = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        for (bt in SculptBrushType.values()) {
            row.addView(UiKit.button(activity, bt.displayName, if (bt == settings.brushType) UiKit.ACCENT_ORANGE else UiKit.BG_CARD, 8, 11f) {
                synchronized(sceneLock) { settings.brushType = bt }
                dialog?.dismiss()
                onDone("Sculpt brush: ${bt.displayName}")
            }, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 8) })
        }
        col.addView(row)

        col.addView(UiKit.sliderRow(activity, "Brush Radius", 0.15f, 2.5f, settings.radius) {
            synchronized(sceneLock) { settings.radius = it }
        })
        col.addView(UiKit.sliderRow(activity, "Brush Strength", 0.05f, 1.0f, settings.strength) {
            synchronized(sceneLock) { settings.strength = it }
        })

        val symCb = CheckBox(activity).apply {
            text = "Mirror X Symmetry"
            setTextColor(Color.WHITE)
            isChecked = settings.symmetryX
            setOnCheckedChangeListener { _, checked -> synchronized(sceneLock) { settings.symmetryX = checked } }
        }
        val invCb = CheckBox(activity).apply {
            text = "Invert Direction (Carve)"
            setTextColor(Color.WHITE)
            isChecked = settings.invert
            setOnCheckedChangeListener { _, checked -> synchronized(sceneLock) { settings.invert = checked } }
        }
        col.addView(symCb)
        col.addView(invCb)

        col.addView(UiKit.button(activity, "Close", UiKit.ACCENT_ORANGE, 8, 12f) {
            dialog?.dismiss()
            onDone("Sculpt settings updated")
        }, LinearLayout.LayoutParams(-1, -2).apply { topMargin = UiKit.dp(activity, 8) })

        dialog = UiKit.darkDialog(activity, "Sculpting Tools", col)
        dialog.show()
    }

    fun showPhysicsDialog(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        physicsEngine: PhysicsEngine,
        onDone: (String) -> Unit
    ) {
        val obj = synchronized(sceneLock) { scene.activeObject() } ?: return
        val col = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        var dialog: AlertDialog? = null

        col.addView(UiKit.label(activity, "Rigid Body Type (${obj.name})", 12f, true, UiKit.ACCENT_ORANGE))
        for (bt in PhysicsBodyType.values()) {
            col.addView(UiKit.button(activity, bt.displayName, if (obj.physics.bodyType == bt) UiKit.ACCENT_ORANGE else UiKit.BG_CARD, 8, 11f) {
                synchronized(sceneLock) { obj.physics.bodyType = bt }
                dialog?.dismiss()
                onDone("${obj.name}: ${bt.displayName}")
            }, LinearLayout.LayoutParams(-1, -2).apply { topMargin = UiKit.dp(activity, 4) })
        }

        col.addView(UiKit.sliderRow(activity, "Mass (kg)", 0.2f, 20f, obj.physics.mass) {
            synchronized(sceneLock) { obj.physics.mass = it }
        })
        col.addView(UiKit.sliderRow(activity, "Bounciness (Restitution)", 0f, 0.95f, obj.physics.restitution) {
            synchronized(sceneLock) { obj.physics.restitution = it }
        })
        col.addView(UiKit.sliderRow(activity, "Friction", 0f, 0.95f, obj.physics.friction) {
            synchronized(sceneLock) { obj.physics.friction = it }
        })

        val simRow = LinearLayout(activity).apply {
            orientation = LinearLayout.HORIZONTAL
            setPadding(0, UiKit.dp(activity, 8), 0, 0)
        }
        simRow.addView(UiKit.button(activity, if (physicsEngine.isRunning) "Pause Sim" else "Run Physics", UiKit.ACCENT_GREEN, 8, 11f) {
            synchronized(sceneLock) {
                if (physicsEngine.isRunning) physicsEngine.pause() else physicsEngine.start(scene)
            }
            dialog?.dismiss()
            onDone(if (physicsEngine.isRunning) "Physics running" else "Physics paused")
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { rightMargin = UiKit.dp(activity, 4) })

        simRow.addView(UiKit.button(activity, "Reset Sim", UiKit.ACCENT_RED, 8, 11f) {
            synchronized(sceneLock) { physicsEngine.reset(scene) }
            dialog?.dismiss()
            onDone("Physics reset")
        }, LinearLayout.LayoutParams(0, -2, 1f))
        col.addView(simRow)

        dialog = UiKit.darkDialog(activity, "Physics & Collision", col)
        dialog.show()
    }
}
