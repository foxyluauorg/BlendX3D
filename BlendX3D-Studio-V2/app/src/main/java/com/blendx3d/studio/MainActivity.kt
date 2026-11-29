package com.blendx3d.studio

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.OpenableColumns
import android.view.Gravity
import android.view.View
import android.view.WindowInsets
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.PopupMenu
import android.widget.SeekBar
import android.widget.TextView
import android.widget.Toast
import com.blendx3d.studio.animation.Keyframe
import com.blendx3d.studio.engine.HistoryManager
import com.blendx3d.studio.engine.Scene
import com.blendx3d.studio.engine.SceneObject
import com.blendx3d.studio.engine.SceneObjectType
import com.blendx3d.studio.engine.ShadingMode
import com.blendx3d.studio.engine.StudioTool
import com.blendx3d.studio.engine.Vec3
import com.blendx3d.studio.engine.WorkspaceMode
import com.blendx3d.studio.io.BlendX3DFormat
import com.blendx3d.studio.io.MeshFormatIO
import com.blendx3d.studio.io.VersionStore
import com.blendx3d.studio.material.PbrMaterial
import com.blendx3d.studio.mesh.EditSelectionMode
import com.blendx3d.studio.mesh.MeshOperations
import com.blendx3d.studio.mesh.MeshToolsExtra
import com.blendx3d.studio.mesh.SculptBrushType
import com.blendx3d.studio.physics.PhysicsEngine
import com.blendx3d.studio.ui.BuildEnvDialog
import com.blendx3d.studio.ui.IconKind
import com.blendx3d.studio.ui.IconView
import com.blendx3d.studio.ui.ModelingDialogs
import com.blendx3d.studio.ui.PipelineDialogs
import com.blendx3d.studio.ui.QuickAction
import com.blendx3d.studio.ui.SelectModeState
import com.blendx3d.studio.ui.StudioDialogs
import com.blendx3d.studio.ui.UiKit
import com.blendx3d.studio.ui.ViewportHudCard
import com.blendx3d.studio.ui.ViewportQuickBar
import com.blendx3d.studio.viewport.StudioViewport
import java.util.Locale

class MainActivity : Activity() {
    companion object {
        private const val REQ_IMPORT_FILE = 4102
        private const val REQ_IMPORT_TEXTURE = 4103
        private const val APP_VERSION = "2.0"
    }

    private val sceneLock = Any()
    private val scene = Scene.createDefault()
    private val history = HistoryManager(40)
    private val physicsEngine = PhysicsEngine()
    private val handler = Handler(Looper.getMainLooper())

    private lateinit var viewport: StudioViewport
    private lateinit var statusTv: TextView
    private lateinit var statsTv: TextView
    private lateinit var hudModeTv: TextView
    private lateinit var hudObjTv: TextView
    private lateinit var hudStatsTv: TextView
    private lateinit var hudXformTv: TextView
    private lateinit var hudCard: ViewportHudCard
    private lateinit var quickBar: ViewportQuickBar
    private lateinit var dockedPanel: com.blendx3d.studio.ui.DockedPanel
    private lateinit var navGizmo: com.blendx3d.studio.ui.NavGizmoView
    private val shadeButtons = ArrayList<Pair<ShadingMode, View>>()
    private var panelVisible = true
    private lateinit var orientBtn: TextView
    private lateinit var snapBtn: TextView
    private lateinit var frameLabelTv: TextView
    private lateinit var timelineView: com.blendx3d.studio.ui.TimelineView
    private lateinit var playBtn: TextView
    private lateinit var modeBtn: TextView
    private lateinit var projectTv: TextView
    private lateinit var contextBar: LinearLayout
    private val toolButtons = LinkedHashMap<StudioTool, View>()
    private val workspaceTabs = LinkedHashMap<String, TextView>()

    private var isPlayingAnimation = false
    private var autosaveCount = 0
    private var lastVersionHash = 0
    private var sessionCrashed = false

    private val animTick = object : Runnable {
        override fun run() {
            if (!isPlayingAnimation) return
            synchronized(sceneLock) {
                val next = if (scene.currentFrame >= scene.endFrame) scene.startFrame else scene.currentFrame + 1
                scene.applyAnimationAtFrame(next)
            }
            refreshHud()
            handler.postDelayed(this, (1000L / scene.fps.coerceIn(1, 60)))
        }
    }

    private val readoutTick = object : Runnable {
        override fun run() {
            updateReadout()
            dockedPanel.refresh()
            navGizmo.invalidate()
            handler.postDelayed(this, 120L)
        }
    }

    private val autosaveTick = object : Runnable {
        override fun run() {
            performAutosave()
            handler.postDelayed(this, 30_000L)
        }
    }

    private fun updateReadout() {
        val txt = synchronized(sceneLock) {
            val a = scene.activeObject()
            if (a == null || panelVisible) "" else String.format(
                Locale.US,
                "Location  %.3f  %.3f  %.3f\nRotation  %.1f°  %.1f°  %.1f°\nScale  %.3f  %.3f  %.3f",
                a.position.x, a.position.y, a.position.z,
                a.rotation.x, a.rotation.y, a.rotation.z,
                a.scale.x, a.scale.y, a.scale.z
            )
        }
        if (hudXformTv.text.toString() != txt) hudXformTv.text = txt
        hudXformTv.visibility = if (txt.isEmpty()) View.GONE else View.VISIBLE
    }

    private fun d(v: Int): Int = UiKit.dp(this, v)

    private fun report(msg: String) {
        runOnUiThread {
            statusTv.text = msg
            refreshHud()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        UiKit.init(this)
        window.statusBarColor = UiKit.BG_TOPBAR
        window.navigationBarColor = UiKit.BG_TOPBAR

        val lock = VersionStore.lockFile(this)
        sessionCrashed = lock.exists()
        try {
            lock.writeText(System.currentTimeMillis().toString())
        } catch (_: Exception) {
        }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(UiKit.BG_TOPBAR)
        }
        // Android 15 draws edge-to-edge: keep all controls clear of status/navigation bars and display cutouts.
        root.setOnApplyWindowInsetsListener { v, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val i = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
                v.setPadding(i.left, i.top, i.right, i.bottom)
            } else {
                @Suppress("DEPRECATION")
                v.setPadding(insets.systemWindowInsetLeft, insets.systemWindowInsetTop, insets.systemWindowInsetRight, insets.systemWindowInsetBottom)
            }
            insets
        }
        root.addView(buildTopBar(), LinearLayout.LayoutParams(-1, d(32)))
        root.addView(buildViewportHeader(), LinearLayout.LayoutParams(-1, d(32)))

        val workspace = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL }
        workspace.addView(buildToolRail(), LinearLayout.LayoutParams(d(40), -1))

        val center = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val contextScroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            setBackgroundColor(UiKit.BG_HEADER)
        }
        contextBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(d(6), d(2), d(6), d(2))
        }
        contextScroll.addView(contextBar, FrameLayout.LayoutParams(-2, -1))
        center.addView(contextScroll, LinearLayout.LayoutParams(-1, d(30)))

        val stage = FrameLayout(this)
        viewport = StudioViewport(this, scene, sceneLock, history, physicsEngine) { msg ->
            runOnUiThread {
                statusTv.text = msg
                refreshHud()
            }
        }
        stage.addView(viewport, FrameLayout.LayoutParams(-1, -1))
        stage.addView(buildViewportHud(), FrameLayout.LayoutParams(-2, -2, Gravity.TOP or Gravity.START).apply {
            setMargins(d(8), d(6), 0, 0)
        })
        navGizmo = com.blendx3d.studio.ui.NavGizmoView(
            this,
            { viewport.studioRenderer.viewAngles() },
            { yaw, pitch -> viewport.studioRenderer.setViewPreset(yaw, pitch); report("View aligned") },
            { f -> viewport.studioRenderer.zoomBy(f) },
            { viewport.studioRenderer.resetView(); report("View reset") },
            {
                synchronized(sceneLock) { scene.useSceneCamera = !scene.useSceneCamera }
                report(if (scene.useSceneCamera) "Camera View" else "User Perspective")
            }
        )
        stage.addView(navGizmo, FrameLayout.LayoutParams(-2, -2, Gravity.TOP or Gravity.END).apply { setMargins(0, d(4), d(4), 0) })
        center.addView(stage, LinearLayout.LayoutParams(-1, 0, 1f))
        workspace.addView(center, LinearLayout.LayoutParams(0, -1, 1f))

        dockedPanel = com.blendx3d.studio.ui.DockedPanel(this, scene, sceneLock, history, ::report, ::openDockTab)
        val dm = resources.displayMetrics
        panelVisible = dm.widthPixels / dm.density >= 560f
        dockedPanel.view.visibility = if (panelVisible) View.VISIBLE else View.GONE
        val panelWidth = (dm.widthPixels * 0.24f).toInt().coerceIn(d(150), d(240))
        workspace.addView(dockedPanel.view, LinearLayout.LayoutParams(panelWidth, -1))

        root.addView(workspace, LinearLayout.LayoutParams(-1, 0, 1f))
        root.addView(buildTimelineBar(), LinearLayout.LayoutParams(-1, d(58)))
        root.addView(buildStatusBar(), LinearLayout.LayoutParams(-1, d(20)))
        setContentView(root)

        refreshHud()
        checkAutosaveRecovery()
        handler.postDelayed(autosaveTick, 30_000L)
        handler.post(readoutTick)
    }

    override fun onResume() {
        super.onResume()
        viewport.onResume()
        handler.removeCallbacks(readoutTick)
        handler.post(readoutTick)
    }

    override fun onPause() {
        super.onPause()
        isPlayingAnimation = false
        handler.removeCallbacks(animTick)
        performAutosave()
        handler.removeCallbacks(readoutTick)
        viewport.onPause()
    }

    override fun onDestroy() {
        super.onDestroy()
        handler.removeCallbacks(animTick)
        handler.removeCallbacks(autosaveTick)
        handler.removeCallbacks(readoutTick)
        if (isFinishing) {
            try {
                VersionStore.lockFile(this).delete()
            } catch (_: Exception) {
            }
        }
    }

    // ------------------------------------------------------------------ menus
    private fun item(title: String, action: () -> Unit): Pair<String, () -> Unit> = Pair(title, action)

    private fun showMenu(anchor: View, items: List<Pair<String, () -> Unit>>) {
        val pm = PopupMenu(this, anchor)
        for ((i, it) in items.withIndex()) pm.menu.add(0, i, i, it.first)
        pm.setOnMenuItemClickListener { item ->
            items[item.itemId].second()
            true
        }
        pm.show()
    }

    private fun menuText(title: String, onClick: (View) -> Unit): TextView = TextView(this).apply {
        text = title
        textSize = UiKit.sp(11.5f)
        setTextColor(UiKit.TEXT_PRIMARY)
        gravity = Gravity.CENTER
        setPadding(d(9), 0, d(9), 0)
        setOnClickListener { onClick(this) }
    }

    private fun buildTopBar(): View {
        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(UiKit.BG_TOPBAR)
        }
        bar.addView(UiKit.label(this, "◆", 14f, true, UiKit.ACCENT_ORANGE).apply {
            gravity = Gravity.CENTER
            setPadding(d(8), 0, d(4), 0)
        }, LinearLayout.LayoutParams(-2, -1))

        bar.addView(menuText("File") { a ->
            showMenu(a, listOf(
                item("New") { newScene() },
                item("Open Project...") {
                    PipelineDialogs.showOpenProjectDialog(this, scene, sceneLock, history, ::launchSystemFileImport, ::report)
                },
                item("Save Project") { saveOrAsk(false) },
                item("Save As...") { saveOrAsk(true) },
                item("Save Version") { quickVersion() },
                item("Import 3D / Project...") { launchSystemFileImport() },
                item("Export 3D Mesh...") { PipelineDialogs.showExportDialog(this, scene, sceneLock, ::report) },
                item("Import Texture...") { launchTexturePicker() },
                item("Export Texture") { report(PipelineDialogs.exportActiveTexture(this, scene, sceneLock)) },
                item("Asset Library...") {
                    PipelineDialogs.showAssetLibraryDialog(this, scene, sceneLock, history, ::launchTexturePicker, ::report)
                },
                item("Version History...") {
                    PipelineDialogs.showVersionHistoryDialog(this, scene, sceneLock, history, ::report)
                },
                item("Recover Autosave...") {
                    PipelineDialogs.showRecoverDialog(this, scene, sceneLock, history, false, ::report)
                },
                item("Build Environment...") { BuildEnvDialog.show(this) }
            ))
        }, LinearLayout.LayoutParams(-2, -1))

        bar.addView(menuText("Edit") { a ->
            showMenu(a, listOf(
                item("Undo") {
                    val undone = synchronized(sceneLock) { history.undo(scene) }
                    report(if (undone != null) "Undo: $undone" else "Nothing to undo")
                },
                item("Redo") {
                    val redone = synchronized(sceneLock) { history.redo(scene) }
                    report(if (redone != null) "Redo: $redone" else "Nothing to redo")
                },
                item("Duplicate Object") {
                    val ok = synchronized(sceneLock) {
                        history.record("Duplicate", scene)
                        scene.duplicateActive() != null
                    }
                    report(if (ok) "Object duplicated" else "No active object")
                },
                item("Delete Object") {
                    val ok = synchronized(sceneLock) {
                        val id = scene.activeObjectId
                        if (id != null) {
                            history.record("Delete", scene)
                            scene.deleteObject(id)
                        } else false
                    }
                    report(if (ok) "Object deleted" else "No active object")
                },
                item("Advanced Mesh Tools...") {
                    ModelingDialogs.showMeshToolsDialog(this, scene, sceneLock, history, ::report)
                }
            ))
        }, LinearLayout.LayoutParams(-2, -1))

        bar.addView(menuText("Render") { a ->
            showMenu(a, listOf(
                item("Render Image...") { openRender() },
                item("Render Queue...") { PipelineDialogs.showRenderQueueDialog(this) }
            ))
        }, LinearLayout.LayoutParams(-2, -1))

        bar.addView(menuText("Window") { a ->
            showMenu(a, listOf(
                item("Toggle Grid") {
                    synchronized(sceneLock) { scene.showGrid = !scene.showGrid }
                    report(if (scene.showGrid) "Grid on" else "Grid off")
                },
                item("Toggle Wire Overlay") {
                    synchronized(sceneLock) { scene.showWireOverlay = !scene.showWireOverlay }
                    report(if (scene.showWireOverlay) "Wire overlay on" else "Wire overlay off")
                },
                item("Reset View") {
                    viewport.studioRenderer.resetView()
                    report("View reset")
                },
                item("Outliner Dialog") { StudioDialogs.showOutlinerDialog(this, scene, sceneLock, history, ::report) },
                item("Material Editor") { StudioDialogs.showMaterialEditorDialog(this, scene, sceneLock, history, ::report) },
                item("Shader Nodes") { StudioDialogs.showNodeEditorDialog(this, scene, sceneLock, history, ::report) },
                item("Modifiers") { StudioDialogs.showModifiersDialog(this, scene, sceneLock, history, ::report) },
                item("Geometry Nodes") { ModelingDialogs.showGeometryNodesDialog(this, scene, sceneLock, history, ::report) },
                item("Physics") { StudioDialogs.showPhysicsDialog(this, scene, sceneLock, physicsEngine, ::report) },
                item("Asset Library") {
                    PipelineDialogs.showAssetLibraryDialog(this, scene, sceneLock, history, ::launchTexturePicker, ::report)
                },
                item("Version History") { PipelineDialogs.showVersionHistoryDialog(this, scene, sceneLock, history, ::report) },
                item("Toggle Properties Panel") { togglePanel() }
            ))
        }, LinearLayout.LayoutParams(-2, -1))

        bar.addView(menuText("Help") { a ->
            showMenu(a, listOf(
                item("About BlendX3D Studio") {
                    AlertDialog.Builder(this)
                        .setTitle("BlendX3D Studio $APP_VERSION")
                        .setMessage("Android-native 3D modeling, sculpting, procedural geometry, rendering and project management.")
                        .setPositiveButton("OK", null)
                        .show()
                }
            ))
        }, LinearLayout.LayoutParams(-2, -1))

        // Workspace tabs
        val tabScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val tabs = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        fun addTab(title: String, onClick: () -> Unit) {
            val t = TextView(this).apply {
                text = title
                textSize = UiKit.sp(11f)
                gravity = Gravity.CENTER
                setTextColor(UiKit.TEXT_PRIMARY)
                setPadding(d(10), 0, d(10), 0)
                setOnClickListener { onClick() }
            }
            workspaceTabs[title] = t
            tabs.addView(t, LinearLayout.LayoutParams(-2, -1))
        }
        addTab("Layout") { setMode(WorkspaceMode.OBJECT) }
        addTab("Modeling") { setMode(WorkspaceMode.EDIT) }
        addTab("Sculpting") { setMode(WorkspaceMode.SCULPT) }
        addTab("Geometry Nodes") { ModelingDialogs.showGeometryNodesDialog(this, scene, sceneLock, history, ::report) }
        addTab("Shading") { StudioDialogs.showMaterialEditorDialog(this, scene, sceneLock, history, ::report) }
        addTab("Rendering") { openRender() }
        tabScroll.addView(tabs, FrameLayout.LayoutParams(-2, -1))
        bar.addView(tabScroll, LinearLayout.LayoutParams(0, -1, 1f))

        projectTv = UiKit.label(this, "Untitled", 10.5f, false, UiKit.TEXT_MUTED).apply {
            gravity = Gravity.CENTER_VERTICAL
            setPadding(d(8), 0, d(8), 0)
        }
        bar.addView(projectTv, LinearLayout.LayoutParams(-2, -1))
        return bar
    }

    private fun objectMenuItems(): List<Pair<String, () -> Unit>> = listOf(
                item("Apply All Transforms") { objectOp("Apply Transforms") { MeshToolsExtra.applyTransform(it, true, true, true); true } },
                item("Apply Location") { objectOp("Apply Location") { MeshToolsExtra.applyTransform(it, true, false, false); true } },
                item("Apply Rotation") { objectOp("Apply Rotation") { MeshToolsExtra.applyTransform(it, false, true, false); true } },
                item("Apply Scale") { objectOp("Apply Scale") { MeshToolsExtra.applyTransform(it, false, false, true); true } },
                item("Origin to Geometry") { objectOp("Origin to Geometry") { MeshToolsExtra.originToGeometry(it) } },
                item("Shade Smooth") { objectOp("Shade Smooth") { it.material.smoothShading = true; it.invalidateMesh(); true } },
                item("Shade Flat") { objectOp("Shade Flat") { it.material.smoothShading = false; it.invalidateMesh(); true } },
                item("Cursor to Selected") {
                    synchronized(sceneLock) { scene.activeObject()?.let { scene.cursor3D = scene.worldPosition(it) } }
                    report("3D cursor moved to selection")
                },
                item("Cursor to World Origin") {
                    synchronized(sceneLock) { scene.cursor3D = Vec3() }
                    report("3D cursor reset to world origin")
                },
                item("Duplicate Object") {
                    val ok = synchronized(sceneLock) {
                        history.record("Duplicate", scene)
                        scene.duplicateActive() != null
                    }
                    report(if (ok) "Object duplicated" else "No active object")
                }
        )

    private fun meshMenuItems(): List<Pair<String, () -> Unit>> = listOf(
                item("Merge by Distance") {
                    var removed = 0
                    objectOp("Merge by Distance") { removed = MeshToolsExtra.mergeByDistance(it.mesh, 0.001f); it.invalidateMesh(); true }
                    report("Merged by distance: removed $removed vertices")
                },
                item("Subdivide (bake)") { objectOp("Subdivide") { MeshToolsExtra.subdivideBake(it.mesh) } },
                item("Flip Normals") { objectOp("Flip Normals") { MeshOperations.flipNormals(it.mesh); it.invalidateMesh(); true } },
                item("Delete Selected Faces") { objectOp("Delete Faces") { MeshOperations.deleteSelectedFaces(it.mesh) } },
                item("Advanced Mesh Tools...") { ModelingDialogs.showMeshToolsDialog(this, scene, sceneLock, history, ::report) }
        )

    private fun objectOp(title: String, action: (SceneObject) -> Boolean) {
        val ok = synchronized(sceneLock) {
            val active = scene.activeObject()
            if (active != null && active.type == SceneObjectType.MESH) {
                history.record(title, scene)
                action(active)
            } else false
        }
        report(if (ok) "$title done" else "$title: select a mesh object")
    }

    private fun toggleOrientation() {
        viewport.studioRenderer.localOrientation = !viewport.studioRenderer.localOrientation
        report(if (viewport.studioRenderer.localOrientation) "Transform orientation: Local" else "Transform orientation: Global")
    }

    private fun toggleSnap() {
        viewport.studioRenderer.snapEnabled = !viewport.studioRenderer.snapEnabled
        report(if (viewport.studioRenderer.snapEnabled) "Snap on (0.25 move, 5° rotate, 0.1 scale)" else "Snap off")
    }

    private fun openRender() {
        PipelineDialogs.showRenderDialog(this, scene, sceneLock, viewport.studioRenderer, ::report)
    }

    private fun headerButton(title: String, onClick: () -> Unit): TextView =
        UiKit.button(this, title, UiKit.BG_BTN, 4, 10.5f, onClick)

    private fun headerMenu(title: String, items: () -> List<Pair<String, () -> Unit>>): TextView =
        menuText("$title") { a -> showMenu(a, items()) }

    private fun buildViewportHeader(): View {
        val scroll = HorizontalScrollView(this).apply {
            isHorizontalScrollBarEnabled = false
            setBackgroundColor(UiKit.BG_HEADER)
        }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(d(4), d(2), d(4), d(2))
        }
        fun add(v: View, w: Int = -2) {
            row.addView(v, LinearLayout.LayoutParams(w, -1).apply { setMargins(d(1), 0, d(1), 0) })
        }
        modeBtn = headerButton("Object Mode ▾") {}
        modeBtn.setOnClickListener {
            showMenu(modeBtn, listOf(
                item("Object Mode") { setMode(WorkspaceMode.OBJECT) },
                item("Edit Mode") { setMode(WorkspaceMode.EDIT) },
                item("Sculpt Mode") { setMode(WorkspaceMode.SCULPT) }
            ))
        }
        add(modeBtn)
        add(headerMenu("View") { viewMenuItems() })
        add(headerMenu("Select") { selectMenuItems() })
        add(headerMenu("Add") {
            listOf(item("Add Object...") { StudioDialogs.showAddObjectDialog(this, scene, sceneLock, history, ::report) })
        })
        add(headerMenu("Object") { objectMenuItems() })
        add(headerMenu("Mesh") { meshMenuItems() })

        orientBtn = headerButton("Global") { toggleOrientation() }
        add(orientBtn)
        snapBtn = headerButton("Snap") { toggleSnap() }
        add(snapBtn)

        shadeButtons.clear()
        for (sm in ShadingMode.values()) {
            val kind = when (sm) {
                ShadingMode.SOLID -> IconKind.SOLID
                ShadingMode.MATERIAL -> IconKind.MATPREVIEW
                ShadingMode.WIREFRAME -> IconKind.WIRE
            }
            val b = IconView(this, kind)
            b.setOnClickListener {
                synchronized(sceneLock) { scene.shadingMode = sm }
                report("Shading: ${sm.displayName}")
            }
            shadeButtons.add(Pair(sm, b))
            add(b, d(28))
        }
        add(headerButton("◧ Panel") { togglePanel() })
        add(headerButton("↶") {
            val undone = synchronized(sceneLock) { history.undo(scene) }
            report(if (undone != null) "Undo: $undone" else "Nothing to undo")
        })
        add(headerButton("↷") {
            val redone = synchronized(sceneLock) { history.redo(scene) }
            report(if (redone != null) "Redo: $redone" else "Nothing to redo")
        })
        scroll.addView(row, FrameLayout.LayoutParams(-2, -1))
        return scroll
    }

    private fun viewMenuItems(): List<Pair<String, () -> Unit>> = listOf(
        item("Front (Z)") { viewport.studioRenderer.setViewPreset(0f, 0f); report("Front view") },
        item("Back") { viewport.studioRenderer.setViewPreset(180f, 0f); report("Back view") },
        item("Right (X)") { viewport.studioRenderer.setViewPreset(90f, 0f); report("Right view") },
        item("Left") { viewport.studioRenderer.setViewPreset(-90f, 0f); report("Left view") },
        item("Top (Y)") { viewport.studioRenderer.setViewPreset(0f, 84f); report("Top view") },
        item("Bottom") { viewport.studioRenderer.setViewPreset(0f, -84f); report("Bottom view") },
        item("Toggle Camera View") {
            synchronized(sceneLock) { scene.useSceneCamera = !scene.useSceneCamera }
            report(if (scene.useSceneCamera) "Camera View" else "User Perspective")
        },
        item("Frame / Reset View") { viewport.studioRenderer.resetView(); report("View reset") },
        item("Toggle Grid") {
            synchronized(sceneLock) { scene.showGrid = !scene.showGrid }
            report(if (scene.showGrid) "Grid on" else "Grid off")
        },
        item("Toggle Wire Overlay") {
            synchronized(sceneLock) { scene.showWireOverlay = !scene.showWireOverlay }
            report(if (scene.showWireOverlay) "Wire overlay on" else "Wire overlay off")
        },
        item("Toggle Properties Panel") { togglePanel() }
    )

    private fun selectMenuItems(): List<Pair<String, () -> Unit>> = listOf(
        item("All") {
            synchronized(sceneLock) { scene.activeObject()?.let { if (scene.workspaceMode == WorkspaceMode.EDIT) it.mesh.selectAll(scene.editSelectionMode) } }
            report("Selected all")
        },
        item("None") {
            synchronized(sceneLock) { scene.activeObject()?.mesh?.clearSelection() }
            report("Selection cleared")
        },
        item("Invert (faces)") {
            synchronized(sceneLock) {
                val m = scene.activeObject()?.mesh
                if (m != null) {
                    val inv = m.faces.indices.filter { it !in m.selectedFaces }
                    m.clearSelection()
                    m.selectedFaces.addAll(inv)
                }
            }
            report("Face selection inverted")
        }
    )

    private fun togglePanel() {
        panelVisible = !panelVisible
        dockedPanel.view.visibility = if (panelVisible) View.VISIBLE else View.GONE
    }

    private fun openDockTab(name: String) {
        when (name) {
            "Modifiers" -> StudioDialogs.showModifiersDialog(this, scene, sceneLock, history, ::report)
            "Material" -> StudioDialogs.showMaterialEditorDialog(this, scene, sceneLock, history, ::report)
            "Physics" -> StudioDialogs.showPhysicsDialog(this, scene, sceneLock, physicsEngine, ::report)
            "Mesh" -> ModelingDialogs.showMeshToolsDialog(this, scene, sceneLock, history, ::report)
            else -> openRender()
        }
    }

    private fun buildToolRail(): View {
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            setPadding(d(3), d(4), d(3), d(4))
            setBackgroundColor(UiKit.BG_PANEL)
        }
        val items = listOf(
            StudioTool.SELECT to IconKind.SELECT,
            StudioTool.CURSOR to IconKind.CURSOR,
            StudioTool.MOVE to IconKind.MOVE,
            StudioTool.ROTATE to IconKind.ROTATE,
            StudioTool.SCALE to IconKind.SCALE
        )
        for ((tool, kind) in items) {
            val btn = IconView(this, kind)
            btn.setOnClickListener {
                synchronized(sceneLock) { scene.activeTool = tool }
                statusTv.text = "${tool.displayName} tool active"
                refreshHud()
            }
            toolButtons[tool] = btn
            col.addView(btn, LinearLayout.LayoutParams(-1, 0, 1f).apply { setMargins(0, d(2), 0, d(2)) })
        }
        val propsBtn = TextView(this).apply {
            text = "⚙"
            textSize = UiKit.sp(17f)
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            background = UiKit.rounded(this@MainActivity, UiKit.BG_BTN, 4, UiKit.OUTLINE, 1)
            setOnClickListener { StudioDialogs.showPropertiesDialog(this@MainActivity, scene, sceneLock, history, ::report) }
        }
        col.addView(propsBtn, LinearLayout.LayoutParams(-1, 0, 1f).apply { setMargins(0, d(2), 0, d(2)) })
        return col
    }

    private fun buildRightViewRail(): View {
        val panel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(d(3), d(4), d(3), d(4))
            setBackgroundColor(UiKit.BG_PANEL)
        }
        val actions = listOf(
            "X" to { viewport.studioRenderer.setViewPreset(90f, 0f); statusTv.text = "Right View (X)" },
            "Y" to { viewport.studioRenderer.setViewPreset(0f, 84f); statusTv.text = "Top View (Y)" },
            "Z" to { viewport.studioRenderer.setViewPreset(0f, 0f); statusTv.text = "Front View (Z)" },
            "Cam" to {
                synchronized(sceneLock) { scene.useSceneCamera = !scene.useSceneCamera }
                statusTv.text = if (scene.useSceneCamera) "Camera View" else "User Perspective"
                refreshHud()
            },
            "Shd" to {
                synchronized(sceneLock) {
                    val vals = ShadingMode.values()
                    scene.shadingMode = vals[(scene.shadingMode.ordinal + 1) % vals.size]
                }
                statusTv.text = "Shading: ${scene.shadingMode.displayName}"
                refreshHud()
            },
            "+" to { viewport.studioRenderer.zoomBy(0.84f) },
            "−" to { viewport.studioRenderer.zoomBy(1.18f) },
            "⌂" to { viewport.studioRenderer.resetView(); statusTv.text = "View reset" }
        )
        for ((lbl, fn) in actions) {
            panel.addView(UiKit.button(this, lbl, UiKit.BG_BTN, 4, 10f, fn), LinearLayout.LayoutParams(-1, 0, 1f).apply {
                setMargins(0, d(2), 0, d(2))
            })
        }
        return panel
    }

    /** Top-left viewport overlay: one quick bar (selection modes + viewport buttons) above the compact HUD card. */
    private fun buildViewportHud(): View {
        val overlay = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        quickBar = ViewportQuickBar(
            this,
            listOf(
                QuickAction(IconKind.VP_WIRECUBE, "Wireframe") {
                    synchronized(sceneLock) {
                        scene.shadingMode =
                            if (scene.shadingMode == ShadingMode.WIREFRAME) ShadingMode.SOLID else ShadingMode.WIREFRAME
                    }
                    report("Shading: ${scene.shadingMode.displayName}")
                },
                QuickAction(IconKind.VP_SHADE, "Smooth / Flat") {
                    objectOp("Smooth / Flat") {
                        it.material.smoothShading = !it.material.smoothShading
                        it.invalidateMesh()
                        true
                    }
                },
                QuickAction(IconKind.VP_GRID, "Grid") {
                    synchronized(sceneLock) { scene.showGrid = !scene.showGrid }
                    report(if (scene.showGrid) "Grid on" else "Grid off")
                },
                QuickAction(IconKind.VP_FRAME, "Frame selected") {
                    viewport.studioRenderer.resetView()
                    report("View framed")
                },
                QuickAction(IconKind.VP_HOME, "Reset view") {
                    viewport.studioRenderer.resetView()
                    report("View reset")
                }
            )
        ) { op ->
            SelectModeState.op = op
            report(op.title)
        }
        hudCard = ViewportHudCard(this)
        hudModeTv = hudCard.titleTv
        hudObjTv = hudCard.objTv
        hudStatsTv = hudCard.statusTv
        hudXformTv = hudCard.xformTv
        overlay.addView(quickBar, LinearLayout.LayoutParams(-2, -2))
        overlay.addView(hudCard.view, LinearLayout.LayoutParams(-2, -2).apply { topMargin = d(6) })
        return overlay
    }

    private fun buildStatusBar(): View {
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(UiKit.BG_TOPBAR)
            setPadding(d(8), 0, d(8), 0)
        }
        statusTv = UiKit.label(this, "BlendX3D Studio $APP_VERSION ready", 10f, false, UiKit.TEXT_MUTED).apply { maxLines = 1 }
        statsTv = UiKit.label(this, "", 10f, false, UiKit.TEXT_MUTED).apply { gravity = Gravity.END; maxLines = 1 }
        row.addView(statusTv, LinearLayout.LayoutParams(0, -2, 1f))
        row.addView(statsTv, LinearLayout.LayoutParams(-2, -2))
        return row
    }

    private fun buildTimelineBar(): View {
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(UiKit.BG_HEADER)
        }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(d(6), d(1), d(6), d(1))
            setBackgroundColor(UiKit.BG_HEADER)
        }
        row.addView(UiKit.label(this, "Timeline", 10.5f, true, UiKit.TEXT_PRIMARY).apply { setPadding(0, 0, d(10), 0) })
        row.addView(UiKit.button(this, "|◀", UiKit.BG_BTN, 4, 10f) { jumpFrame(true) },
            LinearLayout.LayoutParams(d(30), d(22)).apply { rightMargin = d(2) })
        row.addView(UiKit.button(this, "◀", UiKit.BG_BTN, 4, 10f) { stepFrame(-1) },
            LinearLayout.LayoutParams(d(30), d(22)).apply { rightMargin = d(2) })
        playBtn = UiKit.button(this, "▶", UiKit.ACCENT_BLUE, 4, 10f) { toggleAnimationPlayback() }
        row.addView(playBtn, LinearLayout.LayoutParams(d(34), d(22)).apply { rightMargin = d(2) })
        row.addView(UiKit.button(this, "▶|", UiKit.BG_BTN, 4, 10f) { stepFrame(1) },
            LinearLayout.LayoutParams(d(30), d(22)).apply { rightMargin = d(2) })
        row.addView(UiKit.button(this, "▶▶|", UiKit.BG_BTN, 4, 10f) { jumpFrame(false) },
            LinearLayout.LayoutParams(d(30), d(22)).apply { rightMargin = d(8) })

        frameLabelTv = UiKit.label(this, "1", 10.5f, true, UiKit.TEXT_PRIMARY).apply {
            gravity = Gravity.CENTER
            setPadding(d(8), d(2), d(8), d(2))
            background = UiKit.rounded(this@MainActivity, UiKit.BG_FIELD, 3, UiKit.OUTLINE, 1)
        }
        row.addView(frameLabelTv, LinearLayout.LayoutParams(-2, d(22)).apply { rightMargin = d(8) })

        row.addView(UiKit.button(this, "◆ Insert Keyframe", UiKit.BG_BTN, 4, 10f) {
            val msg = synchronized(sceneLock) {
                val active = scene.activeObject()
                if (active != null) {
                    history.record("Insert Keyframe", scene)
                    active.keyframes[scene.currentFrame] = Keyframe(
                        frame = scene.currentFrame,
                        position = active.position.copyVec(),
                        rotation = active.rotation.copyVec(),
                        scale = active.scale.copyVec()
                    )
                    "Keyframe set on ${active.name} at frame ${scene.currentFrame}"
                } else {
                    "No active object"
                }
            }
            report(msg)
        }, LinearLayout.LayoutParams(-2, d(22)).apply { rightMargin = d(4) })

        row.addView(UiKit.button(this, "◇ Delete Keyframe", UiKit.BG_BTN, 4, 10f) {
            val msg = synchronized(sceneLock) {
                val active = scene.activeObject()
                if (active != null && active.keyframes.remove(scene.currentFrame) != null) {
                    "Removed keyframe at frame ${scene.currentFrame}"
                } else {
                    "No keyframe at frame ${scene.currentFrame}"
                }
            }
            report(msg)
        }, LinearLayout.LayoutParams(-2, d(22)))

        val rowScroll = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false; addView(row) }
        col.addView(rowScroll, LinearLayout.LayoutParams(-1, d(24)))

        timelineView = com.blendx3d.studio.ui.TimelineView(this, scene, sceneLock) { frame ->
            synchronized(sceneLock) { scene.applyAnimationAtFrame(frame) }
            refreshHud()
        }
        col.addView(timelineView, LinearLayout.LayoutParams(-1, d(34)))
        return col
    }

    private fun jumpFrame(toStart: Boolean) {
        synchronized(sceneLock) { scene.applyAnimationAtFrame(if (toStart) scene.startFrame else scene.endFrame) }
        refreshHud()
    }

    // ------------------------------------------------------------------ modes + context bar
    private fun setMode(mode: WorkspaceMode) {
        synchronized(sceneLock) { scene.workspaceMode = mode }
        statusTv.text = "${mode.displayName} Mode"
        refreshHud()
    }

    private fun contextButton(title: String, bg: Int, onClick: () -> Unit) {
        contextBar.addView(UiKit.button(this, title, bg, 4, 10f, onClick),
            LinearLayout.LayoutParams(-2, -1).apply { rightMargin = d(4) })
    }

    private fun rebuildContextBar() {
        contextBar.removeAllViews()
        val mode = synchronized(sceneLock) { scene.workspaceMode }

        if (mode == WorkspaceMode.OBJECT) {
            val tool = synchronized(sceneLock) { scene.activeTool }
            contextBar.addView(UiKit.label(this, "Tool: ${tool.displayName}", 10.5f, true, UiKit.TEXT_PRIMARY).apply {
                setPadding(d(4), 0, d(8), 0)
            })
            val cur = synchronized(sceneLock) { scene.shadingMode }
            for (sm in ShadingMode.values()) {
                contextButton(sm.displayName, if (sm == cur) UiKit.ACCENT_BLUE else UiKit.BG_BTN) {
                    synchronized(sceneLock) { scene.shadingMode = sm }
                    statusTv.text = "Shading: ${sm.displayName}"
                    refreshHud()
                }
            }
            contextButton("Grid", if (scene.showGrid) UiKit.ACCENT_BLUE else UiKit.BG_BTN) {
                synchronized(sceneLock) { scene.showGrid = !scene.showGrid }
                refreshHud()
            }
        } else if (mode == WorkspaceMode.EDIT) {
            val selMode = synchronized(sceneLock) { scene.editSelectionMode }
            for (em in EditSelectionMode.values()) {
                val label = when (em) { EditSelectionMode.VERTEX -> "Vertex"; EditSelectionMode.EDGE -> "Edge"; EditSelectionMode.FACE -> "Face" }
                contextButton(label, if (em == selMode) UiKit.ACCENT_BLUE else UiKit.BG_BTN) {
                    synchronized(sceneLock) { scene.editSelectionMode = em }
                    statusTv.text = "Edit Selection: $label"
                    refreshHud()
                }
            }

            fun meshOpBtn(title: String, action: (SceneObject) -> Boolean) {
                contextButton(title, UiKit.BG_CARD) {
                    val ok = synchronized(sceneLock) {
                        val active = scene.activeObject()
                        if (active != null && active.type == SceneObjectType.MESH) {
                            history.record(title, scene)
                            val res = action(active)
                            if (res) active.invalidateMesh()
                            res
                        } else false
                    }
                    statusTv.text = if (ok) "$title applied" else "Select a mesh/face first"
                    refreshHud()
                }
            }

            meshOpBtn("Extrude") { MeshOperations.extrudeSelectedFaces(it.mesh, 0.5f) }
            meshOpBtn("Inset") { MeshOperations.insetSelectedFaces(it.mesh, 0.25f) }
            meshOpBtn("Bevel") { MeshOperations.bevelMesh(it.mesh, 0.14f) }
            meshOpBtn("Loop Cut") { MeshOperations.loopCut(it.mesh, 0, 0.5f) }
            meshOpBtn("Select All") { it.mesh.selectAll(scene.editSelectionMode); true }
            meshOpBtn("Delete Faces") { MeshOperations.deleteSelectedFaces(it.mesh) }
            contextButton("Tools...", UiKit.ACCENT_BLUE) {
                ModelingDialogs.showMeshToolsDialog(this, scene, sceneLock, history, ::report)
            }
        } else if (mode == WorkspaceMode.SCULPT) {
            val curBrush = synchronized(sceneLock) { scene.sculptSettings.brushType }
            for (bt in SculptBrushType.values()) {
                contextButton(bt.displayName, if (bt == curBrush) UiKit.ACCENT_BLUE else UiKit.BG_BTN) {
                    synchronized(sceneLock) { scene.sculptSettings.brushType = bt }
                    statusTv.text = "Sculpt: ${bt.displayName}"
                    refreshHud()
                }
            }
            contextButton("Brush...", UiKit.ACCENT_ORANGE) {
                StudioDialogs.showSculptDialog(this, scene, sceneLock, ::report)
            }
        }
    }

    private fun refreshHud() {
        val camTitle: String
        val objTitle: String
        val statsTitle: String
        val curFrame: Int
        val endFrame: Int
        val startFrame: Int
        val keyCount: Int
        val curTool: StudioTool
        val curMode: WorkspaceMode
        val projectName: String
        val objCount: Int
        val vertCount: Int
        val faceCount: Int
        val gridOn: Boolean

        synchronized(sceneLock) {
            curMode = scene.workspaceMode
            curTool = scene.activeTool
            val active = scene.activeObject()
            camTitle = "${if (scene.useSceneCamera) "Camera View" else "User Perspective"} • ${scene.shadingMode.displayName}"
            objTitle = "(${scene.currentFrame}) Collection | ${active?.name ?: "None"}"
            objCount = scene.objects.size
            vertCount = scene.totalVertexCount()
            faceCount = scene.totalFaceCount()
            gridOn = scene.showGrid
            statsTitle = "Objects $objCount   Verts $vertCount   Faces $faceCount"
            curFrame = scene.currentFrame
            startFrame = scene.startFrame
            endFrame = scene.endFrame
            keyCount = active?.keyframes?.size ?: 0
            projectName = scene.projectName
        }

        hudModeTv.text = camTitle
        hudObjTv.text = objTitle
        hudCard.setStatus(objCount, vertCount, faceCount)
        statsTv.text = statsTitle + "   |   v$APP_VERSION"
        projectTv.text = projectName
        modeBtn.text = "${curMode.displayName} Mode ▾"
        modeBtn.background = UiKit.rounded(
            this,
            when (curMode) {
                WorkspaceMode.OBJECT -> UiKit.BG_BTN
                WorkspaceMode.EDIT -> UiKit.ACCENT_ORANGE
                WorkspaceMode.SCULPT -> UiKit.ACCENT_BLUE
            },
            4, UiKit.OUTLINE, 1
        )

        val activeTab = when (curMode) {
            WorkspaceMode.OBJECT -> "Layout"
            WorkspaceMode.EDIT -> "Modeling"
            WorkspaceMode.SCULPT -> "Sculpting"
        }
        for ((name, tv) in workspaceTabs) {
            val on = name == activeTab
            tv.background = if (on) UiKit.rounded(this, UiKit.BG_HEADER, 3) else null
            tv.setTypeface(null, if (on) Typeface.BOLD else Typeface.NORMAL)
        }

        val curShade = synchronized(sceneLock) { scene.shadingMode }
        quickBar.setActiveOp(SelectModeState.op)
        quickBar.setQuickActive(0, curShade == ShadingMode.WIREFRAME)
        quickBar.setQuickActive(2, gridOn)
        for ((sm, b) in shadeButtons) {
            (b as? IconView)?.selectedBg = if (sm == curShade) UiKit.ACCENT_BLUE else 0
        }
        orientBtn.text = if (viewport.studioRenderer.localOrientation) "Local" else "Global"
        orientBtn.background = UiKit.rounded(this, if (viewport.studioRenderer.localOrientation) UiKit.ACCENT_BLUE else UiKit.BG_BTN, 4, UiKit.OUTLINE, 1)
        snapBtn.background = UiKit.rounded(this, if (viewport.studioRenderer.snapEnabled) UiKit.ACCENT_BLUE else UiKit.BG_BTN, 4, UiKit.OUTLINE, 1)

        for ((tool, btn) in toolButtons) {
            (btn as? IconView)?.selectedBg = if (tool == curTool) UiKit.ACCENT_BLUE else 0
        }

        timelineView.invalidate()
        frameLabelTv.text = "$curFrame  ($startFrame-$endFrame)  $keyCount◆"
        playBtn.text = if (isPlayingAnimation) "⏸" else "▶"
        rebuildContextBar()
    }

    private fun stepFrame(delta: Int) {
        synchronized(sceneLock) {
            scene.applyAnimationAtFrame(scene.currentFrame + delta)
        }
        refreshHud()
    }

    private fun toggleAnimationPlayback() {
        isPlayingAnimation = !isPlayingAnimation
        handler.removeCallbacks(animTick)
        if (isPlayingAnimation) {
            handler.post(animTick)
        }
        refreshHud()
    }

    // ------------------------------------------------------------------ project files
    private fun newScene() {
        synchronized(sceneLock) {
            history.clear()
            scene.copyFrom(Scene.createDefault())
        }
        report("New scene created")
    }

    private fun saveOrAsk(forceAsk: Boolean) {
        val name = synchronized(sceneLock) { scene.projectName }
        if (forceAsk || name == "Untitled") {
            ModelingDialogs.prompt(this, "Project name", name) { n ->
                synchronized(sceneLock) { scene.projectName = n }
                PipelineDialogs.saveProject(this, scene, sceneLock, ::report)
            }
        } else {
            PipelineDialogs.saveProject(this, scene, sceneLock, ::report)
        }
    }

    private fun quickVersion() {
        try {
            val copy = synchronized(sceneLock) { scene.deepCopy() }
            VersionStore.saveVersion(this, copy, "Quick save")
            report("Version saved")
        } catch (e: Exception) {
            report("Version save failed: ${e.message}")
        }
    }

    private fun performAutosave() {
        try {
            val copy = synchronized(sceneLock) { scene.deepCopy() }
            VersionStore.rotatingAutosave(this, copy)
            autosaveCount++
            if (autosaveCount % 10 == 0) {
                val hash = BlendX3DFormat.serialize(copy).hashCode()
                if (hash != lastVersionHash) {
                    lastVersionHash = hash
                    VersionStore.saveVersion(this, copy, "Auto")
                }
            }
        } catch (_: Exception) {
        }
    }

    private fun checkAutosaveRecovery() {
        if (!sessionCrashed) return
        val file = VersionStore.autosaveFile(this)
        if (!file.exists() || file.length() < 20L) return
        PipelineDialogs.showRecoverDialog(this, scene, sceneLock, history, true, ::report)
    }

    private fun launchSystemFileImport() {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "*/*"
        }
        @Suppress("DEPRECATION")
        startActivityForResult(intent, REQ_IMPORT_FILE)
    }

    private fun launchTexturePicker() {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "image/*"
        }
        @Suppress("DEPRECATION")
        startActivityForResult(intent, REQ_IMPORT_TEXTURE)
    }

    @Deprecated("Handled for pure Activity compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (resultCode != RESULT_OK) return
        val uri = data?.data ?: return
        if (requestCode == REQ_IMPORT_FILE) handleImportedUri(uri)
        if (requestCode == REQ_IMPORT_TEXTURE) handleTextureUri(uri)
    }

    private fun handleTextureUri(uri: Uri) {
        try {
            val fileName = resolveFileName(uri)
            val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() }
                ?: throw IllegalStateException("Unable to read file")
            report(PipelineDialogs.applyTexture(this, scene, sceneLock, history, bytes, fileName))
        } catch (e: Exception) {
            Toast.makeText(this, "Texture import error: ${e.message}", Toast.LENGTH_LONG).show()
        }
    }

    private fun handleImportedUri(uri: Uri) {
        try {
            val fileName = resolveFileName(uri)
            val bytes = contentResolver.openInputStream(uri)?.use { it.readBytes() }
                ?: throw IllegalStateException("Unable to read file")
            val lower = fileName.lowercase(Locale.US)
            if (lower.endsWith(BlendX3DFormat.EXTENSION)) {
                val loaded = BlendX3DFormat.deserialize(String(bytes, Charsets.UTF_8))
                synchronized(sceneLock) {
                    history.record("Open Project", scene)
                    scene.copyFrom(loaded)
                }
                report("Loaded project $fileName")
            } else if (lower.endsWith(".png") || lower.endsWith(".jpg") || lower.endsWith(".jpeg") || lower.endsWith(".webp")) {
                report(PipelineDialogs.applyTexture(this, scene, sceneLock, history, bytes, fileName))
            } else {
                val mesh = MeshFormatIO.importFile(bytes, fileName)
                synchronized(sceneLock) {
                    history.record("Import $fileName", scene)
                    val obj = SceneObject(
                        name = fileName.substringBeforeLast("."),
                        type = SceneObjectType.MESH,
                        position = scene.cursor3D.copyVec(),
                        mesh = mesh,
                        material = PbrMaterial.presetClay()
                    )
                    scene.objects.add(obj)
                    scene.activeObjectId = obj.id
                }
                report("Imported $fileName (${mesh.vertices.size} verts)")
            }
        } catch (e: Exception) {
            Toast.makeText(this, "Import error: ${e.message}", Toast.LENGTH_LONG).show()
        }
    }

    private fun resolveFileName(uri: Uri): String {
        contentResolver.query(uri, null, null, null, null)?.use { cursor ->
            val idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
            if (idx >= 0 && cursor.moveToFirst()) {
                return cursor.getString(idx) ?: "imported.obj"
            }
        }
        return uri.lastPathSegment?.substringAfterLast("/") ?: "imported.obj"
    }
}
