package com.blendx3d.studio.ui

import android.app.Activity
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.text.InputType
import android.view.Gravity
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import com.blendx3d.studio.engine.HistoryManager
import com.blendx3d.studio.engine.Scene
import com.blendx3d.studio.engine.SceneObjectType
import java.util.Locale

/** Blender-style docked editors: Outliner on top, Properties (Object transform + tabs) underneath. */
class DockedPanel(
    private val activity: Activity,
    private val scene: Scene,
    private val lock: Any,
    private val history: HistoryManager,
    private val report: (String) -> Unit,
    private val openTab: (String) -> Unit
) {
    val view: LinearLayout = LinearLayout(activity)
    private val outlinerList = LinearLayout(activity)
    private val fields = ArrayList<EditText>()
    private val objectNameTv: TextView
    private var signature = ""

    private fun d(v: Int) = UiKit.dp(activity, v)

    init {
        view.orientation = LinearLayout.VERTICAL
        view.setBackgroundColor(UiKit.BG_PANEL)

        // ---- Outliner
        view.addView(headerBar("Outliner"), LinearLayout.LayoutParams(-1, d(22)))
        outlinerList.orientation = LinearLayout.VERTICAL
        val outScroll = ScrollView(activity).apply {
            setBackgroundColor(UiKit.BG_ROOT)
            addView(outlinerList, android.widget.FrameLayout.LayoutParams(-1, -2))
        }
        view.addView(outScroll, LinearLayout.LayoutParams(-1, 0, 1f))

        // ---- Properties
        view.addView(headerBar("Properties"), LinearLayout.LayoutParams(-1, d(22)))
        val propCol = LinearLayout(activity).apply { orientation = LinearLayout.VERTICAL; setPadding(d(6), d(2), d(6), d(6)) }
        objectNameTv = UiKit.label(activity, "No active object", 11f, true, UiKit.TEXT_PRIMARY)
        propCol.addView(objectNameTv, LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = d(3) })
        val groups = listOf("Location", "Rotation", "Scale")
        for ((g, title) in groups.withIndex()) {
            propCol.addView(UiKit.label(activity, title, 10f, false, UiKit.TEXT_MUTED))
            val row = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
            for (axis in 0 until 3) {
                val et = makeField(g, axis)
                fields.add(et)
                row.addView(et, LinearLayout.LayoutParams(0, d(26), 1f).apply { setMargins(d(1), d(1), d(1), d(3)) })
            }
            propCol.addView(row)
        }
        propCol.addView(UiKit.label(activity, "▾ Transform", 10.5f, true, UiKit.TEXT_PRIMARY), 1,
            LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = d(3) })
        val propScroll = ScrollView(activity).apply { addView(propCol) }

        // Blender-style vertical tab strip
        val strip = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(UiKit.BG_ROOT)
            setPadding(d(2), d(3), d(2), d(3))
        }
        val tabDefs = listOf(
            Pair(IconKind.OBJECT, "Object"), Pair(IconKind.MODIFIER, "Modifiers"), Pair(IconKind.MATERIAL, "Material"),
            Pair(IconKind.PHYSICS, "Physics"), Pair(IconKind.MESH, "Mesh"), Pair(IconKind.RENDER, "Render")
        )
        for ((kind, name) in tabDefs) {
            val icon = IconView(activity, kind)
            if (name == "Object") icon.selectedBg = UiKit.BG_CARD
            icon.setOnClickListener { if (name != "Object") openTab(name) }
            strip.addView(icon, LinearLayout.LayoutParams(-1, d(28)).apply { bottomMargin = d(2) })
        }
        val stripScroll = ScrollView(activity).apply { isVerticalScrollBarEnabled = false; addView(strip) }
        val body = LinearLayout(activity).apply { orientation = LinearLayout.HORIZONTAL }
        body.addView(stripScroll, LinearLayout.LayoutParams(d(30), -1))
        body.addView(propScroll, LinearLayout.LayoutParams(0, -1, 1f))
        view.addView(body, LinearLayout.LayoutParams(-1, 0, 1.25f))
    }

    private fun headerBar(title: String): TextView = TextView(activity).apply {
        text = title
        textSize = UiKit.sp(10.5f)
        setTextColor(UiKit.TEXT_PRIMARY)
        setTypeface(null, Typeface.BOLD)
        gravity = Gravity.CENTER_VERTICAL
        setPadding(d(8), 0, d(8), 0)
        setBackgroundColor(UiKit.BG_CARD)
    }

    private fun makeField(group: Int, axis: Int): EditText = EditText(activity).apply {
        setSingleLine(true)
        textSize = UiKit.sp(10.5f)
        setTextColor(UiKit.TEXT_PRIMARY)
        setHintTextColor(UiKit.TEXT_MUTED)
        hint = "XYZ"[axis].toString()
        gravity = Gravity.CENTER
        setPadding(d(2), 0, d(2), 0)
        background = UiKit.rounded(activity, UiKit.BG_FIELD, 3, UiKit.OUTLINE, 1)
        inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL or InputType.TYPE_NUMBER_FLAG_SIGNED
        imeOptions = EditorInfo.IME_ACTION_DONE or EditorInfo.IME_FLAG_NO_EXTRACT_UI
        setOnEditorActionListener { v, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_DONE) {
                commit(group, axis, this)
                v.clearFocus()
                val imm = activity.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
                imm.hideSoftInputFromWindow(v.windowToken, 0)
                true
            } else false
        }
        setOnFocusChangeListener { _, hasFocus -> if (!hasFocus) commit(group, axis, this) }
    }

    private fun commit(group: Int, axis: Int, et: EditText) {
        val v = et.text.toString().toFloatOrNull()
        var changed = false
        synchronized(lock) {
            val a = scene.activeObject()
            if (a != null && v != null) {
                val vec = when (group) { 0 -> a.position; 1 -> a.rotation; else -> a.scale }
                val cur = when (axis) { 0 -> vec.x; 1 -> vec.y; else -> vec.z }
                val nv = if (group == 2) v.coerceIn(0.001f, 1000f) else v
                if (kotlin.math.abs(cur - nv) > 1e-6f) {
                    history.record("Edit Transform", scene)
                    when (axis) { 0 -> vec.x = nv; 1 -> vec.y = nv; else -> vec.z = nv }
                    changed = true
                }
            }
        }
        if (changed) report("Transform edited") else refreshFields(true)
    }

    private fun refreshFields(force: Boolean) {
        val values: FloatArray? = synchronized(lock) {
            val a = scene.activeObject()
            if (a == null) null else floatArrayOf(
                a.position.x, a.position.y, a.position.z,
                a.rotation.x, a.rotation.y, a.rotation.z,
                a.scale.x, a.scale.y, a.scale.z
            )
        }
        for ((i, et) in fields.withIndex()) {
            et.isEnabled = values != null
            if (values == null) {
                if (et.text.isNotEmpty()) et.setText("")
            } else if (force || !et.hasFocus()) {
                val txt = String.format(Locale.US, if (i in 3..5) "%.1f" else "%.3f", values[i])
                if (et.text.toString() != txt) et.setText(txt)
            }
        }
    }

    /** Cheap periodic refresh: rebuilds the outliner only when the scene structure changed. */
    fun refresh() {
        val sig: String
        synchronized(lock) {
            val sb = StringBuilder()
            sb.append(scene.activeObjectId).append('|')
            for (o in scene.objects) sb.append(o.id).append(o.name).append(o.visible).append(o.parentId).append(';')
            sig = sb.toString()
        }
        if (sig != signature) {
            signature = sig
            rebuildOutliner()
        }
        val name = synchronized(lock) { scene.activeObject()?.name }
        objectNameTv.text = name ?: "No active object"
        refreshFields(false)
    }

    private fun depthOf(obj: com.blendx3d.studio.engine.SceneObject): Int {
        var depth = 0
        var cur = obj.parentId
        while (cur != null && depth < 6) {
            val p = scene.findById(cur) ?: break
            depth++
            cur = p.parentId
        }
        return depth
    }

    private fun rebuildOutliner() {
        outlinerList.removeAllViews()
        val rows = synchronized(lock) { scene.objects.toList() }
        val activeId = synchronized(lock) { scene.activeObjectId }
        val coll = UiKit.label(activity, "▾ Scene Collection", 10.5f, true, UiKit.TEXT_PRIMARY).apply { setPadding(d(6), d(3), d(6), d(3)) }
        outlinerList.addView(coll)
        for (obj in rows) {
            val depth = synchronized(lock) { depthOf(obj) }
            val row = LinearLayout(activity).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(d(10 + depth * 10), d(2), d(2), d(2))
                if (obj.id == activeId) setBackgroundColor(UiKit.ACCENT_BLUE)
                setOnClickListener {
                    synchronized(lock) { scene.activeObjectId = obj.id }
                    report("Selected ${obj.name}")
                }
            }
            val icon = when (obj.type) {
                SceneObjectType.MESH -> "▲"
                SceneObjectType.LIGHT -> "☀"
                SceneObjectType.CAMERA -> "▣"
                else -> "●"
            }
            row.addView(UiKit.label(activity, icon, 10f, false, if (obj.type == SceneObjectType.MESH) Color.rgb(232, 125, 13) else UiKit.TEXT_MUTED).apply {
                setPadding(0, 0, d(5), 0)
            })
            row.addView(UiKit.label(activity, obj.name, 10.5f, obj.id == activeId, UiKit.TEXT_PRIMARY).apply { maxLines = 1 },
                LinearLayout.LayoutParams(0, -2, 1f))
            row.addView(UiKit.label(activity, if (obj.visible) "◉" else "○", 12f, false, UiKit.TEXT_PRIMARY).apply {
                setPadding(d(8), d(2), d(8), d(2))
                setOnClickListener {
                    synchronized(lock) { obj.visible = !obj.visible }
                    report(if (obj.visible) "${obj.name} shown" else "${obj.name} hidden")
                }
            })
            outlinerList.addView(row, LinearLayout.LayoutParams(-1, -2))
        }
    }
}
