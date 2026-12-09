package com.blendx3d.studio.ui

import android.app.Activity
import android.app.AlertDialog
import android.graphics.Bitmap
import android.graphics.Color
import android.os.Handler
import android.os.Looper
import android.text.InputType
import android.widget.CheckBox
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import com.blendx3d.studio.engine.HistoryManager
import com.blendx3d.studio.engine.Scene
import com.blendx3d.studio.engine.SceneObject
import com.blendx3d.studio.engine.SceneObjectType
import com.blendx3d.studio.io.AssetLibrary
import com.blendx3d.studio.io.BlendX3DFormat
import com.blendx3d.studio.io.MeshFileFormat
import com.blendx3d.studio.io.MeshFormatIO
import com.blendx3d.studio.io.PublicStorage
import com.blendx3d.studio.io.VersionStore
import com.blendx3d.studio.material.PbrMaterial
import com.blendx3d.studio.material.ProceduralTextureType
import com.blendx3d.studio.material.TextureIO
import com.blendx3d.studio.render.RaytraceRenderer
import com.blendx3d.studio.render.RenderJobStatus
import com.blendx3d.studio.render.RenderQueue
import com.blendx3d.studio.render.StudioRenderer
import java.io.File
import java.util.Locale
import java.util.concurrent.CancellationException
import java.util.concurrent.atomic.AtomicBoolean

/** Rendering, render queue, project files, versions, recovery, textures and assets. */
object PipelineDialogs {

    private fun act(title: String, action: () -> Unit): Pair<String, () -> Unit> = Pair(title, action)

    private fun rowParams(a: Activity, weight: Float = 1f) =
        LinearLayout.LayoutParams(0, -2, weight).apply { setMargins(2, UiKit.dp(a, 3), 2, UiKit.dp(a, 3)) }

    private fun checkbox(a: Activity, text: String, checked: Boolean, onChange: (Boolean) -> Unit): CheckBox =
        CheckBox(a).apply {
            this.text = text
            textSize = UiKit.sp(11.5f)
            setTextColor(UiKit.TEXT_PRIMARY)
            isChecked = checked
            setOnCheckedChangeListener { _, c -> onChange(c) }
        }

    private fun numberField(a: Activity, value: Int): EditText = EditText(a).apply {
        setText(value.toString())
        inputType = InputType.TYPE_CLASS_NUMBER
        setSingleLine(true)
        textSize = UiKit.sp(12f)
        setTextColor(UiKit.TEXT_PRIMARY)
        setBackgroundColor(UiKit.BG_FIELD)
        setPadding(UiKit.dp(a, 6), UiKit.dp(a, 4), UiKit.dp(a, 6), UiKit.dp(a, 4))
    }

    // ------------------------------------------------------------------ Render
    fun showRenderDialog(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        renderer: StudioRenderer,
        onDone: (String) -> Unit
    ) {
        val col = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        var dialog: AlertDialog? = null
        var renderedBmp: Bitmap? = null
        val cancelled = AtomicBoolean(false)
        val rs = scene.renderSettings

        val preview = ImageView(activity).apply {
            setBackgroundColor(Color.rgb(24, 24, 24))
            scaleType = ImageView.ScaleType.FIT_CENTER
        }
        col.addView(preview, LinearLayout.LayoutParams(-1, UiKit.dp(activity, 130)))
        val progress = ProgressBar(activity, null, android.R.attr.progressBarStyleHorizontal).apply { max = 100; this.progress = 0 }
        col.addView(progress, LinearLayout.LayoutParams(-1, -2).apply { topMargin = UiKit.dp(activity, 4) })
        val statusTv = UiKit.label(activity, "CPU PBR raytracer ready (${rs.width}x${rs.height})", 10.5f, false, UiKit.TEXT_MUTED)
        col.addView(statusTv)

        col.addView(UiKit.panelHeader(activity, "Output Resolution"))
        val widthField = numberField(activity, rs.width)
        val heightField = numberField(activity, rs.height)
        fun setRes(w: Int, h: Int) {
            val cw = w.coerceIn(64, 1920)
            val ch = h.coerceIn(64, 1920)
            synchronized(sceneLock) { rs.width = cw; rs.height = ch }
            widthField.setText(cw.toString())
            heightField.setText(ch.toString())
            statusTv.text = "Resolution ${cw}x${ch}"
        }
        val presetRow = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        for ((lbl, dim) in listOf("320p" to Pair(320, 180), "720p" to Pair(1280, 720), "1080p" to Pair(1920, 1080), "Square" to Pair(1080, 1080))) {
            presetRow.addView(UiKit.button(activity, lbl, UiKit.BG_BTN, 4, 10.5f) { setRes(dim.first, dim.second) }, rowParams(activity))
        }
        col.addView(presetRow)
        val customRow = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL; gravity = android.view.Gravity.CENTER_VERTICAL }
        customRow.addView(UiKit.label(activity, "W", 11f), LinearLayout.LayoutParams(-2, -2))
        customRow.addView(widthField, rowParams(activity))
        customRow.addView(UiKit.label(activity, "H", 11f), LinearLayout.LayoutParams(-2, -2))
        customRow.addView(heightField, rowParams(activity))
        customRow.addView(UiKit.button(activity, "Set", UiKit.BG_BTN, 4, 10.5f) {
            val w = widthField.text.toString().toIntOrNull() ?: rs.width
            val h = heightField.text.toString().toIntOrNull() ?: rs.height
            setRes(w, h)
        }, LinearLayout.LayoutParams(UiKit.dp(activity, 52), -2))
        col.addView(customRow)

        col.addView(UiKit.panelHeader(activity, "Light Paths"))
        col.addView(checkbox(activity, "Shadows", rs.shadowsEnabled) { c -> synchronized(sceneLock) { rs.shadowsEnabled = c } })
        col.addView(checkbox(activity, "Soft shadows (area light)", rs.softShadows) { c -> synchronized(sceneLock) { rs.softShadows = c } })
        col.addView(UiKit.sliderRow(activity, "Light Size (softness)", 0.05f, 2f, rs.lightSize) { v -> synchronized(sceneLock) { rs.lightSize = v } })
        col.addView(UiKit.sliderRowEx(activity, "Shadow Samples", 2f, 32f, rs.shadowSamples.toFloat().coerceIn(2f, 32f), true) { v -> synchronized(sceneLock) { rs.shadowSamples = Math.round(v) } })
        col.addView(checkbox(activity, "Reflections", rs.reflectionsEnabled) { c -> synchronized(sceneLock) { rs.reflectionsEnabled = c } })
        col.addView(UiKit.sliderRowEx(activity, "Reflection Bounces", 0f, 3f, rs.maxBounces.toFloat().coerceIn(0f, 3f), true) { v -> synchronized(sceneLock) { rs.maxBounces = Math.round(v) } })
        col.addView(checkbox(activity, "Transparent background (PNG alpha)", rs.transparentBackground) { c -> synchronized(sceneLock) { rs.transparentBackground = c } })

        val btnRow = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        btnRow.addView(UiKit.button(activity, "Render Image", UiKit.ACCENT_ORANGE, 4, 11.5f) {
            statusTv.text = "Raytracing scene..."
            progress.progress = 0
            cancelled.set(false)
            val sceneCopy = synchronized(sceneLock) { scene.deepCopy() }
            val (camPos, camTarget, fov) = renderer.getCameraSnapshot()
            Thread {
                try {
                    val bmp = RaytraceRenderer.render(sceneCopy, camPos, camTarget, fov, { pct ->
                        activity.runOnUiThread { progress.progress = pct }
                    }, { cancelled.get() })
                    activity.runOnUiThread {
                        renderedBmp = bmp
                        preview.setImageBitmap(bmp)
                        statusTv.text = "Render complete (${bmp.width}x${bmp.height})"
                    }
                } catch (e: CancellationException) {
                    // dialog closed
                } catch (e: Throwable) {
                    activity.runOnUiThread { statusTv.text = "Render error: ${e.message}" }
                }
            }.start()
        }, rowParams(activity, 1.2f))
        btnRow.addView(UiKit.button(activity, "Add to Queue", UiKit.BG_BTN, 4, 11.5f) {
            val sceneCopy = synchronized(sceneLock) { scene.deepCopy() }
            val (camPos, camTarget, fov) = renderer.getCameraSnapshot()
            val n = RenderQueue.snapshot().size + 1
            RenderQueue.enqueue(activity, sceneCopy, camPos, camTarget, fov, "Job${n}_${sceneCopy.renderSettings.width}x${sceneCopy.renderSettings.height}")
            statusTv.text = "Queued job $n (${sceneCopy.renderSettings.width}x${sceneCopy.renderSettings.height})"
            onDone("Added render job to queue")
        }, rowParams(activity))
        col.addView(btnRow)

        val btnRow2 = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        btnRow2.addView(UiKit.button(activity, "Save PNG", UiKit.ACCENT_GREEN, 4, 11.5f) {
            val bmp = renderedBmp
            if (bmp == null) {
                statusTv.text = "Render an image first."
            } else {
                try {
                    val name = "BlendX3D_Render_${System.currentTimeMillis()}.png"
                    val where = PublicStorage.saveBytes(activity, name, "image/png", TextureIO.pngBytes(bmp), pictures = true)
                    statusTv.text = "Saved: $where"
                    onDone("Rendered PNG saved to $where")
                } catch (e: Exception) {
                    statusTv.text = "Save error: ${e.message}"
                }
            }
        }, rowParams(activity))
        btnRow2.addView(UiKit.button(activity, "Render Queue...", UiKit.BG_BTN, 4, 11.5f) { showRenderQueueDialog(activity) }, rowParams(activity))
        btnRow2.addView(UiKit.button(activity, "Close", UiKit.BG_BTN, 4, 11.5f) { dialog?.dismiss() }, rowParams(activity, 0.6f))
        col.addView(btnRow2)

        val d = UiKit.darkDialog(activity, "Render Properties", col)
        d.setOnDismissListener { cancelled.set(true) }
        dialog = d
        d.show()
    }

    fun showRenderQueueDialog(activity: Activity) {
        val col = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        var dialog: AlertDialog? = null
        val list = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        val handler = Handler(Looper.getMainLooper())

        fun rebuild() {
            list.removeAllViews()
            val jobs = RenderQueue.snapshot()
            if (jobs.isEmpty()) {
                list.addView(UiKit.label(activity, "Queue is empty. Use \"Add to Queue\" in Render Properties.", 11f, false, UiKit.TEXT_MUTED))
            }
            for (job in jobs) {
                val row = LinearLayout(activity).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = android.view.Gravity.CENTER_VERTICAL
                    background = UiKit.rounded(activity, UiKit.BG_CARD, 4, UiKit.OUTLINE, 1)
                    setPadding(UiKit.dp(activity, 8), UiKit.dp(activity, 5), UiKit.dp(activity, 6), UiKit.dp(activity, 5))
                }
                val info = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
                info.addView(UiKit.label(activity, "#${job.id}  ${job.width}x${job.height}", 11.5f, true))
                val st = when (job.status) {
                    RenderJobStatus.QUEUED -> "Queued"
                    RenderJobStatus.RUNNING -> "Rendering ${job.progress}%"
                    RenderJobStatus.DONE -> "Done: ${job.output}"
                    RenderJobStatus.FAILED -> "Failed: ${job.error}"
                    RenderJobStatus.CANCELLED -> "Cancelled"
                }
                info.addView(UiKit.label(activity, st, 10f, false, UiKit.TEXT_MUTED))
                row.addView(info, LinearLayout.LayoutParams(0, -2, 1f))
                if (job.status == RenderJobStatus.QUEUED || job.status == RenderJobStatus.RUNNING) {
                    row.addView(UiKit.button(activity, "Cancel", UiKit.BG_BTN, 4, 10.5f) {
                        RenderQueue.cancel(job.id)
                    }, LinearLayout.LayoutParams(UiKit.dp(activity, 64), -2))
                }
                list.addView(row, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = UiKit.dp(activity, 4) })
            }
        }
        rebuild()
        col.addView(list)
        val btns = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        btns.addView(UiKit.button(activity, "Clear Finished", UiKit.BG_BTN, 4, 11f) { RenderQueue.clearFinished() }, rowParams(activity))
        btns.addView(UiKit.button(activity, "Close", UiKit.ACCENT_BLUE, 4, 11f) { dialog?.dismiss() }, rowParams(activity))
        col.addView(btns)

        RenderQueue.onChanged = {
            handler.removeCallbacksAndMessages(null)
            handler.postDelayed({ if (dialog?.isShowing == true) rebuild() }, 120L)
        }
        val d = UiKit.darkDialog(activity, "Render Queue", col)
        d.setOnDismissListener {
            RenderQueue.onChanged = null
            handler.removeCallbacksAndMessages(null)
        }
        dialog = d
        d.show()
    }

    // ------------------------------------------------------------------ Textures
    fun applyTexture(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        history: HistoryManager,
        bytes: ByteArray,
        fileName: String
    ): String {
        val bmp = TextureIO.decodeBytes(bytes) ?: return "Not a readable image: $fileName"
        val name = fileName.substringBeforeLast(".")
        val msg = synchronized(sceneLock) {
            val active = scene.activeObject()
            if (active != null && active.type == SceneObjectType.MESH) {
                history.record("Import Texture", scene)
                TextureIO.applyBitmap(active.material, bmp)
                "Texture applied to ${active.name}"
            } else {
                "Texture saved to library (select a mesh to apply)"
            }
        }
        try {
            val lib = Bitmap.createScaledBitmap(bmp, minOf(bmp.width, 1024), minOf(bmp.height, 1024), true)
            AssetLibrary.addTexture(activity, name, TextureIO.pngBytes(lib))
        } catch (_: Exception) {
        }
        return msg
    }

    fun exportActiveTexture(activity: Activity, scene: Scene, sceneLock: Any): String {
        val mat: PbrMaterial = synchronized(sceneLock) { scene.activeObject()?.material?.deepCopy() } ?: return "Select an object first"
        val bmp = TextureIO.toBitmap(mat, 512)
        val name = "${PublicStorage.safeName(mat.name)}_albedo_${System.currentTimeMillis()}.png"
        return try {
            "Texture exported to " + PublicStorage.saveBytes(activity, name, "image/png", TextureIO.pngBytes(bmp), pictures = true)
        } catch (e: Exception) {
            "Texture export failed: ${e.message}"
        }
    }

    // ------------------------------------------------------------------ Asset library
    fun showAssetLibraryDialog(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        history: HistoryManager,
        onPickTexture: () -> Unit,
        onDone: (String) -> Unit
    ) {
        val col = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        var dialog: AlertDialog? = null
        val list = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }

        fun assetRow(title: String, vararg actions: Pair<String, () -> Unit>): LinearLayout {
            val row = LinearLayout(activity).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = android.view.Gravity.CENTER_VERTICAL
                background = UiKit.rounded(activity, UiKit.BG_CARD, 4, UiKit.OUTLINE, 1)
                setPadding(UiKit.dp(activity, 8), UiKit.dp(activity, 3), UiKit.dp(activity, 3), UiKit.dp(activity, 3))
            }
            row.addView(UiKit.label(activity, title, 11.5f), LinearLayout.LayoutParams(0, -2, 1f))
            for ((lbl, fn) in actions) {
                row.addView(UiKit.button(activity, lbl, UiKit.BG_BTN, 4, 10.5f) { fn() }, LinearLayout.LayoutParams(-2, -2).apply { leftMargin = UiKit.dp(activity, 3) })
            }
            return row
        }

        fun rebuild() {
            list.removeAllViews()
            list.addView(UiKit.panelHeader(activity, "Models"))
            val models = AssetLibrary.listModels(activity)
            if (models.isEmpty()) list.addView(UiKit.label(activity, "No saved models yet.", 10.5f, false, UiKit.TEXT_MUTED))
            for (f in models) {
                list.addView(assetRow(f.name.removeSuffix(BlendX3DFormat.EXTENSION),
                    act("Insert") {
                        try {
                            val ok = synchronized(sceneLock) {
                                history.record("Insert Asset", scene)
                                AssetLibrary.insertModel(f, scene) != null
                            }
                            onDone(if (ok) "Inserted ${f.nameWithoutExtension}" else "Asset is empty")
                        } catch (e: Exception) {
                            onDone("Insert failed: ${e.message}")
                        }
                    },
                    act("Delete") { f.delete(); rebuild() }
                ), LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = UiKit.dp(activity, 3) })
            }
            list.addView(UiKit.panelHeader(activity, "Textures"))
            val textures = AssetLibrary.listTextures(activity)
            if (textures.isEmpty()) list.addView(UiKit.label(activity, "No textures yet. Import one below.", 10.5f, false, UiKit.TEXT_MUTED))
            for (f in textures) {
                list.addView(assetRow(f.name,
                    act("Apply") {
                        try {
                            val bmp = TextureIO.decodeBytes(f.readBytes())
                            val msg = synchronized(sceneLock) {
                                val a = scene.activeObject()
                                if (bmp != null && a != null && a.type == SceneObjectType.MESH) {
                                    history.record("Apply Texture", scene)
                                    TextureIO.applyBitmap(a.material, bmp)
                                    "Applied ${f.name} to ${a.name}"
                                } else "Select a mesh object first"
                            }
                            onDone(msg)
                        } catch (e: Exception) {
                            onDone("Apply failed: ${e.message}")
                        }
                    },
                    act("Export") {
                        try {
                            onDone("Exported to " + PublicStorage.saveBytes(activity, f.name, "image/png", f.readBytes(), pictures = true))
                        } catch (e: Exception) {
                            onDone("Export failed: ${e.message}")
                        }
                    },
                    act("Delete") { f.delete(); rebuild() }
                ), LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = UiKit.dp(activity, 3) })
            }
        }
        rebuild()
        col.addView(list)

        val btns = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        btns.addView(UiKit.button(activity, "Add Selected Object", UiKit.ACCENT_BLUE, 4, 11f) {
            val obj = synchronized(sceneLock) { scene.activeObject()?.deepCopy() }
            if (obj == null) {
                onDone("Select an object first")
            } else {
                ModelingDialogs.prompt(activity, "Asset name", obj.name) { name ->
                    try {
                        AssetLibrary.addModel(activity, obj, name)
                        rebuild()
                        onDone("Saved asset $name")
                    } catch (e: Exception) {
                        onDone("Save failed: ${e.message}")
                    }
                }
            }
        }, rowParams(activity))
        btns.addView(UiKit.button(activity, "Import Texture...", UiKit.BG_BTN, 4, 11f) {
            dialog?.dismiss()
            onPickTexture()
        }, rowParams(activity))
        btns.addView(UiKit.button(activity, "Close", UiKit.BG_BTN, 4, 11f) { dialog?.dismiss() }, rowParams(activity, 0.6f))
        col.addView(btns)
        val d = UiKit.darkDialog(activity, "Asset Library", col)
        dialog = d
        d.show()
    }

    // ------------------------------------------------------------------ Versions + recovery
    fun showVersionHistoryDialog(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        history: HistoryManager,
        onDone: (String) -> Unit
    ) {
        val col = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        var dialog: AlertDialog? = null
        val list = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }

        fun rebuild() {
            list.removeAllViews()
            val versions = VersionStore.list(activity)
            if (versions.isEmpty()) list.addView(UiKit.label(activity, "No versions saved yet. Versions are also created when you save the project.", 10.5f, false, UiKit.TEXT_MUTED))
            for (v in versions) {
                val row = LinearLayout(activity).apply {
                    orientation = LinearLayout.HORIZONTAL
                    gravity = android.view.Gravity.CENTER_VERTICAL
                    background = UiKit.rounded(activity, UiKit.BG_CARD, 4, UiKit.OUTLINE, 1)
                    setPadding(UiKit.dp(activity, 8), UiKit.dp(activity, 3), UiKit.dp(activity, 3), UiKit.dp(activity, 3))
                }
                val info = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
                info.addView(UiKit.label(activity, v.label, 11.5f, true))
                info.addView(UiKit.label(activity, VersionStore.formatTime(v.time), 10f, false, UiKit.TEXT_MUTED))
                row.addView(info, LinearLayout.LayoutParams(0, -2, 1f))
                row.addView(UiKit.button(activity, "Restore", UiKit.BG_BTN, 4, 10.5f) {
                    try {
                        val loaded = BlendX3DFormat.loadFromFile(v.file)
                        synchronized(sceneLock) {
                            history.record("Restore Version", scene)
                            scene.copyFrom(loaded)
                        }
                        dialog?.dismiss()
                        onDone("Restored version: ${v.label}")
                    } catch (e: Exception) {
                        onDone("Restore failed: ${e.message}")
                    }
                }, LinearLayout.LayoutParams(-2, -2).apply { leftMargin = UiKit.dp(activity, 3) })
                row.addView(UiKit.button(activity, "Delete", UiKit.BG_BTN, 4, 10.5f) { v.file.delete(); rebuild() },
                    LinearLayout.LayoutParams(-2, -2).apply { leftMargin = UiKit.dp(activity, 3) })
                list.addView(row, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = UiKit.dp(activity, 3) })
            }
        }
        rebuild()
        col.addView(list)
        val btns = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        btns.addView(UiKit.button(activity, "Save Version Now", UiKit.ACCENT_BLUE, 4, 11f) {
            ModelingDialogs.prompt(activity, "Version label", "Manual save") { label ->
                try {
                    val copy = synchronized(sceneLock) { scene.deepCopy() }
                    VersionStore.saveVersion(activity, copy, label)
                    rebuild()
                    onDone("Version saved: $label")
                } catch (e: Exception) {
                    onDone("Version save failed: ${e.message}")
                }
            }
        }, rowParams(activity))
        btns.addView(UiKit.button(activity, "Close", UiKit.BG_BTN, 4, 11f) { dialog?.dismiss() }, rowParams(activity, 0.6f))
        col.addView(btns)
        val d = UiKit.darkDialog(activity, "Version History", col)
        dialog = d
        d.show()
    }

    fun showRecoverDialog(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        history: HistoryManager,
        crashed: Boolean,
        onDone: (String) -> Unit
    ) {
        val candidates = listOf(
            Pair("Latest autosave", VersionStore.autosaveFile(activity)),
            Pair("Previous autosave", VersionStore.autosavePrevFile(activity))
        ).filter { it.second.exists() && it.second.length() > 20L }
        if (candidates.isEmpty()) {
            onDone("No autosave available to recover")
            return
        }
        val items = candidates.map { "${it.first}  (${VersionStore.formatTime(it.second.lastModified())})" }.toTypedArray()
        AlertDialog.Builder(activity)
            .setTitle(if (crashed) "Previous session ended unexpectedly" else "Recover Autosave")
            .setItems(items) { _, which ->
                try {
                    val loaded = BlendX3DFormat.loadFromFile(candidates[which].second)
                    synchronized(sceneLock) {
                        history.record("Recover Autosave", scene)
                        scene.copyFrom(loaded)
                    }
                    onDone("Recovered ${candidates[which].first.lowercase(Locale.US)}")
                } catch (e: Exception) {
                    onDone("Recovery failed: ${e.message}")
                }
            }
            .setNegativeButton(if (crashed) "Start Fresh" else "Cancel", null)
            .show()
    }

    // ------------------------------------------------------------------ Project + mesh files
    fun saveProject(activity: Activity, scene: Scene, sceneLock: Any, onDone: (String) -> Unit) {
        try {
            val copy = synchronized(sceneLock) { scene.deepCopy() }
            val safe = PublicStorage.safeName(copy.projectName)
            val dir = File(activity.filesDir, "projects").apply { mkdirs() }
            val file = File(dir, "$safe${BlendX3DFormat.EXTENSION}")
            VersionStore.atomicSave(copy, file)
            VersionStore.saveVersion(activity, copy, "Saved $safe")
            val where = try {
                PublicStorage.saveBytes(activity, file.name, "application/octet-stream", file.readBytes())
            } catch (e: Exception) {
                "app storage"
            }
            onDone("Saved $safe (also in $where)")
        } catch (e: Exception) {
            onDone("Save failed: ${e.message}")
        }
    }

    fun showOpenProjectDialog(
        activity: Activity,
        scene: Scene,
        sceneLock: Any,
        history: HistoryManager,
        onPickFromDevice: () -> Unit,
        onDone: (String) -> Unit
    ) {
        val dir = File(activity.filesDir, "projects")
        val files = dir.listFiles { f -> f.name.endsWith(BlendX3DFormat.EXTENSION) }?.sortedByDescending { it.lastModified() } ?: emptyList()
        val names = files.map { it.name } + "Browse device storage..."
        AlertDialog.Builder(activity)
            .setTitle("Open Project")
            .setItems(names.toTypedArray()) { _, which ->
                if (which == files.size) {
                    onPickFromDevice()
                } else {
                    try {
                        val loaded = BlendX3DFormat.loadFromFile(files[which])
                        synchronized(sceneLock) {
                            history.record("Open Project", scene)
                            scene.copyFrom(loaded)
                        }
                        onDone("Opened ${files[which].name}")
                    } catch (e: Exception) {
                        onDone("Open failed: ${e.message}")
                    }
                }
            }
            .setNegativeButton("Cancel", null)
            .show()
    }

    fun showExportDialog(activity: Activity, scene: Scene, sceneLock: Any, onDone: (String) -> Unit) {
        val col = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL }
        var dialog: AlertDialog? = null
        col.addView(UiKit.label(activity, "Exports all visible meshes (modifiers applied) to Downloads/BlendX3D.", 10.5f, false, UiKit.TEXT_MUTED))
        for (fmt in MeshFileFormat.values()) {
            col.addView(UiKit.button(activity, "Export ${fmt.label}", UiKit.BG_BTN, 4, 11.5f) {
                try {
                    val dir = File(activity.filesDir, "exports").apply { mkdirs() }
                    val safe = PublicStorage.safeName(scene.projectName)
                    val file = File(dir, "$safe.${fmt.ext}")
                    synchronized(sceneLock) { MeshFormatIO.exportScene(scene, fmt, file) }
                    val where = try {
                        PublicStorage.saveBytes(activity, file.name, "application/octet-stream", file.readBytes())
                    } catch (e: Exception) {
                        "app exports folder"
                    }
                    dialog?.dismiss()
                    onDone("Exported ${file.name} to $where")
                } catch (e: Exception) {
                    onDone("Export failed: ${e.message}")
                }
            }, LinearLayout.LayoutParams(-1, -2).apply { topMargin = UiKit.dp(activity, 4) })
        }
        col.addView(UiKit.button(activity, "Close", UiKit.ACCENT_BLUE, 4, 11.5f) { dialog?.dismiss() },
            LinearLayout.LayoutParams(-1, -2).apply { topMargin = UiKit.dp(activity, 8) })
        val d = UiKit.darkDialog(activity, "Export 3D Mesh", col)
        dialog = d
        d.show()
    }
}
