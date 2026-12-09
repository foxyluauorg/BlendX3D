package com.blendx3d.studio.ui

import android.app.AlertDialog
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.view.Gravity
import android.view.View
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.SeekBar
import android.widget.TextView
import java.util.Locale

/** Blender 4.x inspired theme. All sizes scale with the device screen (see [init]). */
object UiKit {
    // Blender default dark theme palette
    val BG_TOPBAR = Color.rgb(29, 29, 29)
    val BG_HEADER = Color.rgb(48, 48, 48)
    val BG_ROOT = Color.rgb(36, 36, 36)
    val BG_PANEL = Color.rgb(48, 48, 48)
    val BG_CARD = Color.rgb(61, 61, 61)
    val BG_BTN = Color.rgb(84, 84, 84)
    val BG_FIELD = Color.rgb(29, 29, 29)
    val ACCENT_ORANGE = Color.rgb(232, 125, 13)
    val ACCENT_BLUE = Color.rgb(71, 114, 179)
    val ACCENT_GREEN = Color.rgb(98, 148, 56)
    val ACCENT_RED = Color.rgb(193, 62, 62)
    val OUTLINE = Color.rgb(20, 20, 20)
    val TEXT_PRIMARY = Color.rgb(230, 230, 230)
    val TEXT_MUTED = Color.rgb(160, 160, 160)

    /** Scale relative to a 360dp tall landscape phone; clamped so tablets and tiny screens stay usable. */
    var uiScale: Float = 1f
        private set

    fun init(context: Context) {
        val dm = context.resources.displayMetrics
        val shortDp = minOf(dm.widthPixels, dm.heightPixels) / dm.density
        uiScale = (shortDp / 360f).coerceIn(0.85f, 1.45f)
    }

    fun dp(context: Context, v: Int): Int = (v * uiScale * context.resources.displayMetrics.density + 0.5f).toInt()

    fun sp(size: Float): Float = size * uiScale

    fun rounded(context: Context, color: Int, radiusDp: Int, strokeColor: Int = 0, strokeDp: Int = 0): GradientDrawable =
        GradientDrawable().apply {
            setColor(color)
            cornerRadius = dp(context, radiusDp.coerceAtMost(5)).toFloat()
            if (strokeDp > 0) setStroke(dp(context, strokeDp), strokeColor)
        }

    fun label(context: Context, text: String, sizeSp: Float = 12f, bold: Boolean = false, color: Int = TEXT_PRIMARY): TextView =
        TextView(context).apply {
            this.text = text
            textSize = sp(sizeSp)
            setTextColor(color)
            if (bold) setTypeface(null, Typeface.BOLD)
        }

    /** Panel title bar in the style of Blender's collapsible panel headers. */
    fun panelHeader(context: Context, title: String): TextView =
        TextView(context).apply {
            text = title
            textSize = sp(11.5f)
            setTextColor(TEXT_PRIMARY)
            setTypeface(null, Typeface.BOLD)
            setPadding(dp(context, 8), dp(context, 5), dp(context, 8), dp(context, 5))
            background = rounded(context, BG_CARD, 3)
        }

    fun button(
        context: Context,
        text: String,
        bgColor: Int = BG_BTN,
        radiusDp: Int = 4,
        textSizeSp: Float = 11f,
        onClick: () -> Unit
    ): TextView = TextView(context).apply {
        this.text = text
        textSize = sp(textSizeSp)
        gravity = Gravity.CENTER
        maxLines = 2
        setTextColor(TEXT_PRIMARY)
        setPadding(dp(context, 8), dp(context, 5), dp(context, 8), dp(context, 5))
        background = rounded(context, bgColor, radiusDp, OUTLINE, 1)
        setOnClickListener { onClick() }
    }

    fun sliderRow(
        context: Context,
        title: String,
        minVal: Float,
        maxVal: Float,
        initial: Float,
        onChange: (Float) -> Unit
    ): LinearLayout = sliderRowEx(context, title, minVal, maxVal, initial, false, onChange)

    fun sliderRowEx(
        context: Context,
        title: String,
        minVal: Float,
        maxVal: Float,
        initial: Float,
        integer: Boolean,
        onChange: (Float) -> Unit
    ): LinearLayout {
        val row = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(context, 3), 0, dp(context, 3))
        }
        fun fmt(v: Float): String = if (integer) String.format(Locale.US, "%d", Math.round(v)) else String.format(Locale.US, "%.2f", v)
        val header = LinearLayout(context).apply { orientation = LinearLayout.HORIZONTAL }
        val titleTv = label(context, title, 11.5f, false, TEXT_PRIMARY)
        val valTv = label(context, fmt(initial), 11.5f, true, TEXT_PRIMARY).apply {
            gravity = Gravity.END
            setPadding(dp(context, 6), dp(context, 1), dp(context, 6), dp(context, 1))
            background = rounded(context, BG_FIELD, 3)
        }
        header.addView(titleTv, LinearLayout.LayoutParams(0, -2, 1f))
        header.addView(valTv, LinearLayout.LayoutParams(dp(context, 64), -2))
        row.addView(header)

        val steps = if (integer) Math.round(maxVal - minVal).coerceAtLeast(1) else 200
        val initProgress = (((initial - minVal) / (maxVal - minVal)).coerceIn(0f, 1f) * steps).toInt()
        val seek = SeekBar(context).apply {
            max = steps
            progress = initProgress
            setOnSeekBarChangeListener(object : SeekBar.OnSeekBarChangeListener {
                override fun onProgressChanged(sb: SeekBar?, progress: Int, fromUser: Boolean) {
                    val v = if (integer) minVal + progress else minVal + (progress.toFloat() / steps.toFloat()) * (maxVal - minVal)
                    valTv.text = fmt(v)
                    if (fromUser) onChange(v)
                }
                override fun onStartTrackingTouch(sb: SeekBar?) {}
                override fun onStopTrackingTouch(sb: SeekBar?) {}
            })
        }
        row.addView(seek, LinearLayout.LayoutParams(-1, -2))
        return row
    }

    fun darkDialog(context: Context, title: String, content: View): AlertDialog {
        val wrapper = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(BG_PANEL)
            setPadding(dp(context, 10), dp(context, 8), dp(context, 10), dp(context, 8))
        }
        wrapper.addView(panelHeader(context, title), LinearLayout.LayoutParams(-1, -2).apply { bottomMargin = dp(context, 6) })
        val dm0 = context.resources.displayMetrics
        val scroller = MaxHeightScrollView(context, (dm0.heightPixels * 0.72f).toInt())
        scroller.addView(content)
        wrapper.addView(scroller, LinearLayout.LayoutParams(-1, -2))
        val dlg = AlertDialog.Builder(context).setView(wrapper).create()
        dlg.setOnShowListener {
            val dm = context.resources.displayMetrics
            dlg.window?.setLayout((dm.widthPixels * 0.78f).toInt().coerceAtMost(dp(context, 560)), android.view.ViewGroup.LayoutParams.WRAP_CONTENT)
            dlg.window?.setBackgroundDrawable(rounded(context, BG_PANEL, 4, OUTLINE, 1))
        }
        return dlg
    }
}

/** ScrollView that never grows taller than [maxHeightPx], so dialogs fit short landscape screens. */
class MaxHeightScrollView(context: Context, private val maxHeightPx: Int) : ScrollView(context) {
    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        super.onMeasure(widthMeasureSpec, View.MeasureSpec.makeMeasureSpec(maxHeightPx, View.MeasureSpec.AT_MOST))
    }
}
