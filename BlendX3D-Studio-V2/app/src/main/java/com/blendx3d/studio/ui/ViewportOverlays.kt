package com.blendx3d.studio.ui

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.style.ForegroundColorSpan
import android.text.style.StyleSpan
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import java.util.Locale
import kotlin.math.abs

/** Selection operation chosen in the quick bar (mirrors Blender's Set / Extend / Subtract / Invert / Intersect). */
enum class SelectOp(val title: String) {
    SET("Set a new selection"),
    EXTEND("Extend existing selection"),
    SUBTRACT("Subtract from existing selection"),
    DIFFERENCE("Inverse existing selection"),
    INTERSECT("Intersect existing selection")
}

/** Shared state so the viewport picking code can read the active selection operation. */
object SelectModeState {
    @Volatile
    var op: SelectOp = SelectOp.SET
}

/** One button of the right-hand half of the quick bar. */
class QuickAction(val icon: IconKind, val title: String, val onClick: () -> Unit)

private object OverlayColors {
    val BAR_BG = Color.argb(235, 32, 32, 32)
    val BTN = Color.rgb(69, 69, 69)
    val BTN_ICON = Color.rgb(232, 232, 232)
    val DIVIDER = Color.rgb(58, 58, 58)
    val CARD_BG = Color.argb(230, 32, 32, 32)
    val CARD_STROKE = Color.argb(22, 255, 255, 255)
    val CHROME_ICON = Color.argb(170, 255, 255, 255)
}

/**
 * One single dark bar holding the five selection-mode buttons, a thin divider and the five viewport
 * quick buttons (wireframe, smooth/flat, grid, frame, home). Every button shares the same colours;
 * the active one is blue.
 */
class ViewportQuickBar(
    context: Context,
    quickActions: List<QuickAction>,
    private val onSelectOp: (SelectOp) -> Unit
) : LinearLayout(context) {

    private val selectButtons = LinkedHashMap<SelectOp, IconView>()
    private val quickButtons = ArrayList<IconView>()

    init {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        val pad = UiKit.dp(context, 2)
        setPadding(pad, pad, pad, pad)
        background = GradientDrawable().apply {
            setColor(OverlayColors.BAR_BG)
            cornerRadius = UiKit.dp(context, 8).toFloat()
        }

        val selectKinds = listOf(
            SelectOp.SET to IconKind.SEL_SET,
            SelectOp.EXTEND to IconKind.SEL_EXTEND,
            SelectOp.SUBTRACT to IconKind.SEL_SUBTRACT,
            SelectOp.DIFFERENCE to IconKind.SEL_DIFFERENCE,
            SelectOp.INTERSECT to IconKind.SEL_INTERSECT
        )
        for ((op, kind) in selectKinds) {
            val b = makeButton(kind, op.title) {
                setActiveOp(op)
                onSelectOp(op)
            }
            selectButtons[op] = b
            addView(b, buttonParams())
        }

        val divider = View(context).apply { setBackgroundColor(OverlayColors.DIVIDER) }
        addView(divider, LinearLayout.LayoutParams(UiKit.dp(context, 1), UiKit.dp(context, 20)).apply {
            setMargins(UiKit.dp(context, 4), 0, UiKit.dp(context, 4), 0)
        })

        for (qa in quickActions) {
            val b = makeButton(qa.icon, qa.title) { qa.onClick() }
            quickButtons.add(b)
            addView(b, buttonParams())
        }
        setActiveOp(SelectModeState.op)
    }

    private fun buttonParams(): LinearLayout.LayoutParams =
        LinearLayout.LayoutParams(UiKit.dp(context, 30), UiKit.dp(context, 26)).apply {
            setMargins(UiKit.dp(context, 1), 0, UiKit.dp(context, 1), 0)
        }

    private fun makeButton(kind: IconKind, title: String, onClick: () -> Unit): IconView =
        IconView(context, kind, OverlayColors.BTN_ICON).apply {
            iconInset = 0.17f
            cornerPx = UiKit.dp(context, 5).toFloat()
            selectedBg = OverlayColors.BTN
            contentDescription = title
            if (Build.VERSION.SDK_INT >= 26) tooltipText = title
            setOnClickListener { onClick() }
        }

    fun setActiveOp(op: SelectOp) {
        for ((k, v) in selectButtons) v.selectedBg = if (k == op) UiKit.ACCENT_BLUE else OverlayColors.BTN
    }

    /** Highlights a quick button (e.g. wireframe on, grid on). */
    fun setQuickActive(index: Int, active: Boolean) {
        quickButtons.getOrNull(index)?.selectedBg = if (active) UiKit.ACCENT_BLUE else OverlayColors.BTN
    }
}

/**
 * Compact "User Perspective" card: small by default, dark background, a plain chevron to collapse it
 * and a plain grip to resize it (double tap the grip to reset). Size and collapsed state persist.
 */
class ViewportHudCard(private val context: Context) {

    companion object {
        const val DEFAULT_SCALE = 0.72f
        const val MIN_SCALE = 0.6f
        const val MAX_SCALE = 2.4f
        private const val BASE_WIDTH_DP = 210f
        private const val PREFS = "bx_hud_ui2"
    }

    private val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private var scale = prefs.getFloat("sc", DEFAULT_SCALE).coerceIn(MIN_SCALE, MAX_SCALE)
    private var collapsed = prefs.getBoolean("hide", false)
    private val unit = UiKit.uiScale * context.resources.displayMetrics.density
    private val touchSlop = ViewConfiguration.get(context).scaledTouchSlop

    val titleTv = TextView(context)
    val statusTv = TextView(context)
    val objTv = TextView(context)
    val xformTv = TextView(context)
    private val divider = View(context)
    private val card = LinearLayout(context)
    private val chevronClose = IconView(context, IconKind.CHEVRON_LEFT, OverlayColors.CHROME_ICON)
    private val chevronOpen = IconView(context, IconKind.CHEVRON_RIGHT, Color.WHITE)
    private val grip = IconView(context, IconKind.GRIP, OverlayColors.CHROME_ICON)

    /** Add this to the viewport overlay. */
    val view = FrameLayout(context)

    private var lastStatus = Triple(-1, -1, -1)
    private var lastGripUp = 0L

    init {
        titleTv.setTypeface(null, Typeface.BOLD)
        titleTv.setTextColor(Color.WHITE)
        titleTv.maxLines = 1
        statusTv.setTextColor(UiKit.TEXT_MUTED)
        statusTv.maxLines = 1
        objTv.setTextColor(Color.rgb(255, 170, 64))
        objTv.maxLines = 1
        xformTv.setTextColor(Color.rgb(200, 200, 200))
        divider.setBackgroundColor(OverlayColors.DIVIDER)

        card.orientation = LinearLayout.VERTICAL
        card.background = GradientDrawable().apply {
            setColor(OverlayColors.CARD_BG)
            setStroke(1, OverlayColors.CARD_STROKE)
            cornerRadius = UiKit.dp(context, 4).toFloat()
        }
        card.addView(titleTv, LinearLayout.LayoutParams(-1, -2))
        card.addView(statusTv, LinearLayout.LayoutParams(-1, -2))
        card.addView(divider, LinearLayout.LayoutParams(-1, 1).apply { topMargin = UiKit.dp(context, 3); bottomMargin = UiKit.dp(context, 3) })
        card.addView(objTv, LinearLayout.LayoutParams(-1, -2))
        card.addView(xformTv, LinearLayout.LayoutParams(-1, -2))
        view.addView(card, FrameLayout.LayoutParams((BASE_WIDTH_DP * unit * scale).toInt(), -2))

        // Plain icons (no box behind them) that stay a fixed, tappable size whatever the card scale is.
        val touch = UiKit.dp(context, 26)
        chevronClose.iconInset = 0.25f
        chevronClose.contentDescription = "Collapse"
        chevronClose.setOnClickListener { setCollapsed(true) }
        view.addView(chevronClose, FrameLayout.LayoutParams(touch, touch, Gravity.TOP or Gravity.END))

        chevronOpen.iconInset = 0.2f
        chevronOpen.selectedBg = UiKit.ACCENT_BLUE
        chevronOpen.cornerPx = UiKit.dp(context, 4).toFloat()
        chevronOpen.contentDescription = "Expand"
        chevronOpen.setOnClickListener { setCollapsed(false) }
        view.addView(chevronOpen, FrameLayout.LayoutParams(touch, touch, Gravity.TOP or Gravity.START))

        grip.iconInset = 0.28f
        grip.contentDescription = "Resize"
        installGripTouch()
        view.addView(grip, FrameLayout.LayoutParams(UiKit.dp(context, 24), UiKit.dp(context, 24), Gravity.BOTTOM or Gravity.END))

        applyScale()
        applyCollapsed()
    }

    fun setStatus(objects: Int, verts: Int, faces: Int) {
        val now = Triple(objects, verts, faces)
        if (now == lastStatus) return
        lastStatus = now
        val sb = SpannableStringBuilder()
        appendStat(sb, "Objects", compact(objects))
        appendStat(sb, "Verts", compact(verts))
        appendStat(sb, "Faces", compact(faces))
        statusTv.text = sb
    }

    private fun appendStat(sb: SpannableStringBuilder, label: String, value: String) {
        if (sb.isNotEmpty()) sb.append("   ")
        val labelStart = sb.length
        sb.append(label).append(' ')
        sb.setSpan(ForegroundColorSpan(UiKit.TEXT_MUTED), labelStart, sb.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        val valueStart = sb.length
        sb.append(value)
        sb.setSpan(StyleSpan(Typeface.BOLD), valueStart, sb.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
        sb.setSpan(ForegroundColorSpan(UiKit.TEXT_PRIMARY), valueStart, sb.length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
    }

    private fun compact(n: Int): String = when {
        n >= 1_000_000 -> String.format(Locale.US, "%.1fM", n / 1_000_000.0)
        n >= 1_000 -> String.format(Locale.US, "%.1fk", n / 1_000.0)
        else -> n.toString()
    }

    private fun px(v: Float): Int = (v * unit * scale + 0.5f).toInt()

    private fun applyScale() {
        titleTv.textSize = UiKit.sp(12.5f) * scale
        statusTv.textSize = UiKit.sp(9.5f) * scale
        objTv.textSize = UiKit.sp(10.5f) * scale
        xformTv.textSize = UiKit.sp(9.5f) * scale
        // Right padding is fixed so the unscaled collapse chevron never covers text.
        card.setPadding(px(10f), px(8f), UiKit.dp(context, 20), px(8f))
        val lp = card.layoutParams
        lp.width = (BASE_WIDTH_DP * unit * scale).toInt()
        card.layoutParams = lp
    }

    private fun setCollapsed(value: Boolean) {
        collapsed = value
        prefs.edit().putBoolean("hide", value).apply()
        applyCollapsed()
    }

    private fun applyCollapsed() {
        val shown = if (collapsed) View.GONE else View.VISIBLE
        card.visibility = shown
        grip.visibility = shown
        chevronClose.visibility = shown
        chevronOpen.visibility = if (collapsed) View.VISIBLE else View.GONE
    }

    @SuppressLint("ClickableViewAccessibility")
    private fun installGripTouch() {
        var startRawX = 0f
        var startScale = 1f
        var moved = false
        grip.setOnTouchListener { v, e ->
            when (e.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    startRawX = e.rawX
                    startScale = scale
                    moved = false
                    v.parent?.requestDisallowInterceptTouchEvent(true)
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = e.rawX - startRawX
                    if (abs(dx) > touchSlop) moved = true
                    if (moved) {
                        val baseW = BASE_WIDTH_DP * unit * startScale
                        scale = (startScale * (baseW + dx) / baseW).coerceIn(MIN_SCALE, MAX_SCALE)
                        applyScale()
                    }
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (!moved && e.eventTime - lastGripUp < 320L) {
                        scale = DEFAULT_SCALE
                        applyScale()
                    }
                    lastGripUp = if (moved) 0L else e.eventTime
                    prefs.edit().putFloat("sc", scale).apply()
                    true
                }
                MotionEvent.ACTION_CANCEL -> true
                else -> false
            }
        }
    }
}
