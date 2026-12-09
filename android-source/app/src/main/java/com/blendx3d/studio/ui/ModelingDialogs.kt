package com.blendx3d.studio.ui

import android.app.Activity
import android.app.AlertDialog
import android.graphics.Color
import android.text.InputType
import android.view.Gravity
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import com.blendx3d.studio.engine.HistoryManager
import com.blendx3d.studio.engine.Scene
import com.blendx3d.studio.engine.SceneObject
import com.blendx3d.studio.engine.SceneObjectType
import com.blendx3d.studio.geonodes.GeoNode
import com.blendx3d.studio.geonodes.GeoNodeType
import com.blendx3d.studio.geonodes.GeometryNodes
import com.blendx3d.studio.material.PbrMaterial
import com.blendx3d.studio.mesh.EditSelectionMode
import com.blendx3d.studio.mesh.EditableMesh
import com.blendx3d.studio.mesh.MeshOperations

/** Advanced mesh tools and the Geometry Nodes editor. */
object ModelingDialogs {

    fun prompt(activity: Activity, title: String, initial: String, onOk: (String) -> Unit) {
        val input = EditText(activity).apply {
            setText(initial)
            setSelectAllOnFocus(true)
            setSingleLine(true)
            setTextColor(UiKit.TEXT_PRIMARY)
            setBackgroundColor(UiKit.BG_FIELD)
            setPadding(UiKit.dp(activity, 8), UiKit.dp(activity, 6), UiKit.dp(activity, 8), UiKit.dp(activity, 6))
        }
        val box = LinearLayout(activity).apply {
            setPadding(UiKit.dp(activity, 12), UiKit.dp(activity, 8), UiKit.dp(activity, 12), 0)
            addView(input, LinearLayout.LayoutParams(-1, -2))
        }
        AlertDialog.Builder(activity)
            .setTitle(title)
            .setView(box)
            .setPositiveButton("OK") { _, _ ->
                val v = input.text.toString().trim()
                if (v.isNotEmpty()) onOk(v)
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    fun showMeshToolsDialog(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        history: HistoryManager,
        onDone: (String) -> Unit
    ) {
        val col = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        var dialog: AlertDialog? = null
        var extrude = 0.5f
        var inset = 0.25f
        var bevel = 0.14f
        var cutPos = 0.5f
        var cutCount = 1
        var axis = 0

        fun runOp(title: String, action: (EditableMesh) -> Boolean) {
            val msg = synchronized(sceneLock) {
                val active = scene.activeObject()
                if (active != null && active.type == SceneObjectType.MESH) {
                    history.record(title, scene)
                    val ok = action(active.mesh)
                    if (ok) active.invalidateMesh()
                    if (ok) "$title applied" else "$title: select faces first"
                } else {
                    "Select a mesh object first"
                }
            }
            onDone(msg)
        }

        // --- Selection modes (vertex / edge / face)
        col.addView(UiKit.panelHeader(activity, "Selection Mode"))
        val modeRow = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        val modeButtons = ArrayList<Pair<EditSelectionMode, TextView>>()
        fun refreshModes() {
            val cur = synchronized(sceneLock) { scene.editSelectionMode }
            for ((m, b) in modeButtons) b.background = UiKit.rounded(activity, if (m == cur) UiKit.ACCENT_BLUE else UiKit.BG_BTN, 4, UiKit.OUTLINE, 1)
        }
        for (m in EditSelectionMode.values()) {
            val label = when (m) { EditSelectionMode.VERTEX -> "Vertex"; EditSelectionMode.EDGE -> "Edge"; EditSelectionMode.FACE -> "Face" }
            val b = UiKit.button(activity, label, UiKit.BG_BTN, 4, 11f) {
                synchronized(sceneLock) { scene.editSelectionMode = m }
                refreshModes()
                onDone("Edit selection: $label")
            }
            modeButtons.add(Pair(m, b))
            modeRow.addView(b, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 4) })
        }
        col.addView(modeRow)
        refreshModes()

        val selRow = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        selRow.addView(UiKit.button(activity, "Select All", UiKit.BG_BTN, 4, 10.5f) {
            synchronized(sceneLock) { scene.activeObject()?.let { it.mesh.selectAll(scene.editSelectionMode) } }
            onDone("Selected all")
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 2, 2, 4) })
        selRow.addView(UiKit.button(activity, "None", UiKit.BG_BTN, 4, 10.5f) {
            synchronized(sceneLock) { scene.activeObject()?.mesh?.clearSelection() }
            onDone("Selection cleared")
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 2, 2, 4) })
        selRow.addView(UiKit.button(activity, "Invert Faces", UiKit.BG_BTN, 4, 10.5f) {
            synchronized(sceneLock) {
                val m = scene.activeObject()?.mesh
                if (m != null) {
                    val inv = m.faces.indices.filter { it !in m.selectedFaces }
                    m.clearSelection()
                    m.selectedFaces.addAll(inv)
                }
            }
            onDone("Face selection inverted")
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 2, 2, 4) })
        col.addView(selRow)

        // --- Extrude / Inset / Bevel
        col.addView(UiKit.panelHeader(activity, "Extrude / Inset / Bevel"))
        col.addView(UiKit.sliderRow(activity, "Extrude Distance", -2f, 3f, extrude) { extrude = it })
        col.addView(UiKit.sliderRow(activity, "Inset Amount", 0.05f, 0.85f, inset) { inset = it })
        col.addView(UiKit.sliderRow(activity, "Bevel Width", 0.03f, 0.45f, bevel) { bevel = it })
        val opRow = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        opRow.addView(UiKit.button(activity, "Extrude", UiKit.BG_BTN, 4, 11f) { runOp("Extrude") { MeshOperations.extrudeSelectedFaces(it, extrude) } },
            LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 4) })
        opRow.addView(UiKit.button(activity, "Inset", UiKit.BG_BTN, 4, 11f) { runOp("Inset") { MeshOperations.insetSelectedFaces(it, inset) } },
            LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 4) })
        opRow.addView(UiKit.button(activity, "Bevel", UiKit.BG_BTN, 4, 11f) { runOp("Bevel") { MeshOperations.bevelMesh(it, bevel) } },
            LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 4) })
        col.addView(opRow)

        // --- Loop cut
        col.addView(UiKit.panelHeader(activity, "Loop Cut"))
        val axisRow = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        val axisButtons = ArrayList<TextView>()
        fun refreshAxis() {
            for ((i, b) in axisButtons.withIndex()) b.background = UiKit.rounded(activity, if (i == axis) UiKit.ACCENT_BLUE else UiKit.BG_BTN, 4, UiKit.OUTLINE, 1)
        }
        for ((i, name) in listOf("X", "Y", "Z").withIndex()) {
            val b = UiKit.button(activity, "Axis $name", UiKit.BG_BTN, 4, 11f) { axis = i; refreshAxis() }
            axisButtons.add(b)
            axisRow.addView(b, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 4) })
        }
        col.addView(axisRow)
        refreshAxis()
        col.addView(UiKit.sliderRowEx(activity, "Number of Cuts", 1f, 8f, cutCount.toFloat(), true) { cutCount = Math.round(it).coerceIn(1, 8) })
        col.addView(UiKit.sliderRow(activity, "Position (single cut)", 0.05f, 0.95f, cutPos) { cutPos = it })
        col.addView(UiKit.button(activity, "Apply Loop Cut", UiKit.BG_BTN, 4, 11f) {
            runOp("Loop Cut") { mesh ->
                var any = false
                if (cutCount == 1) {
                    any = MeshOperations.loopCut(mesh, axis, cutPos)
                } else {
                    for (i in 1..cutCount) {
                        if (MeshOperations.loopCut(mesh, axis, i.toFloat() / (cutCount + 1).toFloat())) any = true
                    }
                }
                any
            }
        }, LinearLayout.LayoutParams(-1, -2).apply { setMargins(2, 4, 2, 4) })

        // --- Misc
        col.addView(UiKit.panelHeader(activity, "Mesh"))
        val miscRow = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        miscRow.addView(UiKit.button(activity, "Delete Faces", UiKit.BG_BTN, 4, 10.5f) { runOp("Delete Faces") { MeshOperations.deleteSelectedFaces(it) } },
            LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 4) })
        miscRow.addView(UiKit.button(activity, "Flip Normals", UiKit.BG_BTN, 4, 10.5f) { runOp("Flip Normals") { MeshOperations.flipNormals(it); true } },
            LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 4) })
        col.addView(miscRow)

        col.addView(UiKit.button(activity, "Close", UiKit.ACCENT_BLUE, 4, 12f) { dialog?.dismiss() },
            LinearLayout.LayoutParams(-1, -2).apply { topMargin = UiKit.dp(activity, 6) })
        val d = UiKit.darkDialog(activity, "Advanced Mesh Tools", col)
        dialog = d
        d.show()
    }

    // ------------------------------------------------------------------ Geometry nodes
    private val GEO_HEADER = Color.rgb(29, 114, 94)

    fun showGeometryNodesDialog(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        history: HistoryManager,
        onDone: (String) -> Unit
    ) {
        val root = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        var dialog: AlertDialog? = null
        val listCol = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        val statusTv = UiKit.label(activity, "Chain: ${GeometryNodes.chain.size} nodes", 10.5f, false, UiKit.TEXT_MUTED)

        fun rebuild() {
            listCol.removeAllViews()
            val chain = GeometryNodes.chain
            for ((index, node) in chain.withIndex()) {
                val card = LinearLayout(activity).apply {
                    orientation = LinearLayout.VERTICAL
                    background = UiKit.rounded(activity, UiKit.BG_CARD, 4, UiKit.OUTLINE, 1)
                    setPadding(0, 0, 0, UiKit.dp(activity, 4))
                }
                val head = LinearLayout(activity).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = Gravity.CENTER_VERTICAL
                    background = UiKit.rounded(activity, GEO_HEADER, 4)
                    setPadding(UiKit.dp(activity, 6), UiKit.dp(activity, 2), UiKit.dp(activity, 2), UiKit.dp(activity, 2))
                }
                val kind = if (node.type.isSource) "Geometry" else "Operator"
                head.addView(UiKit.label(activity, "${index + 1}. ${node.type.displayName}  ($kind)", 11.5f, true, Color.WHITE),
                    LinearLayout.LayoutParams(0, -2, 1f))
                head.addView(UiKit.button(activity, "▲", GEO_HEADER, 3, 11f) {
                    if (index > 0) { val n = chain.removeAt(index); chain.add(index - 1, n); rebuild() }
                }, LinearLayout.LayoutParams(UiKit.dp(activity, 32), -2))
                head.addView(UiKit.button(activity, "▼", GEO_HEADER, 3, 11f) {
                    if (index < chain.size - 1) { val n = chain.removeAt(index); chain.add(index + 1, n); rebuild() }
                }, LinearLayout.LayoutParams(UiKit.dp(activity, 32), -2))
                head.addView(UiKit.button(activity, "✕", GEO_HEADER, 3, 11f) {
                    chain.removeAt(index); rebuild()
                }, LinearLayout.LayoutParams(UiKit.dp(activity, 32), -2))
                card.addView(head, LinearLayout.LayoutParams(-1, -2))
                for ((pi, p) in node.type.params.withIndex()) {
                    val row = UiKit.sliderRowEx(activity, p.name, p.min, p.max, node.v(pi).coerceIn(p.min, p.max), p.integer) { node.values[pi] = it }
                    row.setPadding(UiKit.dp(activity, 8), UiKit.dp(activity, 2), UiKit.dp(activity, 8), UiKit.dp(activity, 2))
                    card.addView(row)
                }
                listCol.addView(card, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = UiKit.dp(activity, 4) })
            }
            statusTv.text = "Chain: ${chain.size} nodes  •  geometry flows top to bottom"
        }
        rebuild()

        root.addView(UiKit.label(activity, "Procedural object generation. Nodes run top to bottom; a geometry node joins its shape into the result.", 10.5f, false, UiKit.TEXT_MUTED))
        root.addView(listCol, LinearLayout.LayoutParams(-1, -2).apply { topMargin = UiKit.dp(activity, 4) })

        val addRow = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        addRow.addView(UiKit.button(activity, "+ Add Node", UiKit.BG_BTN, 4, 11f) {
            val types = GeoNodeType.values()
            AlertDialog.Builder(activity).setTitle("Add Node")
                .setItems(types.map { (if (it.isSource) "Geometry: " else "Operator: ") + it.displayName }.toTypedArray()) { _, which ->
                    GeometryNodes.chain.add(GeoNode(types[which]))
                    rebuild()
                }.show()
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 4) })
        addRow.addView(UiKit.button(activity, "Presets", UiKit.BG_BTN, 4, 11f) {
            AlertDialog.Builder(activity).setTitle("Node Presets")
                .setItems(GeometryNodes.presetNames.toTypedArray()) { _, which ->
                    GeometryNodes.chain.clear()
                    GeometryNodes.chain.addAll(GeometryNodes.presetChain(GeometryNodes.presetNames[which]).map { it.copyNode() })
                    rebuild()
                }.show()
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 4) })
        addRow.addView(UiKit.button(activity, "Clear", UiKit.BG_BTN, 4, 11f) {
            GeometryNodes.chain.clear(); rebuild()
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 4, 2, 4) })
        root.addView(addRow)
        root.addView(statusTv)

        val genRow = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        genRow.addView(UiKit.button(activity, "Generate Object", UiKit.ACCENT_ORANGE, 4, 12f) {
            statusTv.text = "Generating..."
            val nodes = GeometryNodes.chain.map { it.copyNode() }
            Thread {
                try {
                    val mesh = GeometryNodes.evaluate(nodes)
                    activity.runOnUiThread {
                        synchronized(sceneLock) {
                            history.record("Geometry Nodes", scene)
                            val count = scene.objects.count { it.name.startsWith("GeoNodes") }
                            val name = if (count == 0) "GeoNodes" else "GeoNodes.${count.toString().padStart(3, '0')}"
                            val obj = SceneObject(
                                name = name,
                                type = SceneObjectType.MESH,
                                position = scene.cursor3D.copyVec(),
                                mesh = mesh,
                                material = PbrMaterial.presetClay().apply { this.name = "${name}Mat" }
                            )
                            scene.objects.add(obj)
                            scene.activeObjectId = obj.id
                        }
                        statusTv.text = "Generated ${mesh.vertices.size} verts, ${mesh.faces.size} faces"
                        onDone("Generated procedural object (${mesh.vertices.size} verts)")
                    }
                } catch (e: Throwable) {
                    activity.runOnUiThread { statusTv.text = "Error: ${e.message}" }
                }
            }.start()
        }, LinearLayout.LayoutParams(0, -2, 1f).apply { setMargins(2, 6, 2, 4) })
        genRow.addView(UiKit.button(activity, "Close", UiKit.BG_BTN, 4, 12f) { dialog?.dismiss() },
            LinearLayout.LayoutParams(UiKit.dp(activity, 72), -2).apply { setMargins(2, 6, 2, 4) })
        root.addView(genRow)

        val d = UiKit.darkDialog(activity, "Geometry Nodes", root)
        dialog = d
        d.show()
    }
}
