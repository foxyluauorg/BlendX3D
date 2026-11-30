package com.blendx3d.studio.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Typeface
import android.view.MotionEvent
import android.view.View
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin

/** Blender-style viewport navigation gizmo: clickable X/Y/Z axis balls plus zoom/home/camera buttons. */
class NavGizmoView(
    context: Context,
    private val angles: () -> Pair<Float, Float>,
    private val onView: (yaw: Float, pitch: Float) -> Unit,
    private val onZoom: (factor: Float) -> Unit,
    private val onHome: () -> Unit,
    private val onCamera: () -> Unit
) : View(context) {

    private class Ball(val label: String, val color: Int, val x: Float, val y: Float, val depth: Float, val positive: Boolean, val yaw: Float, val pitch: Float)

    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val density = resources.displayMetrics.density * UiKit.uiScale
    private var balls: List<Ball> = emptyList()
    private val buttons = listOf("+", "−", "⌂", "▣")
    private var buttonCenters = FloatArray(0)

    private val axisColors = intArrayOf(Color.rgb(240, 70, 90), Color.rgb(140, 220, 0), Color.rgb(44, 143, 255))
    private val axisNames = arrayOf("X", "Y", "Z")

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        setMeasuredDimension((112 * density).toInt(), (150 * density).toInt())
    }

    private fun computeBalls(cx: Float, cy: Float, r: Float): List<Ball> {
        val (yawDeg, pitchDeg) = angles()
        val yaw = Math.toRadians(yawDeg.toDouble())
        val pitch = Math.toRadians(pitchDeg.toDouble())
        val right = floatArrayOf(cos(yaw).toFloat(), 0f, -sin(yaw).toFloat())
        val up = floatArrayOf((-sin(pitch) * sin(yaw)).toFloat(), cos(pitch).toFloat(), (-sin(pitch) * cos(yaw)).toFloat())
        val dir = floatArrayOf((cos(pitch) * sin(yaw)).toFloat(), sin(pitch).toFloat(), (cos(pitch) * cos(yaw)).toFloat())
        val out = ArrayList<Ball>()
        val views = arrayOf(
            floatArrayOf(90f, 0f), floatArrayOf(-90f, 0f),
            floatArrayOf(0f, 84f), floatArrayOf(0f, -84f),
            floatArrayOf(0f, 0f), floatArrayOf(180f, 0f)
        )
        for (k in 0 until 3) {
            for (sign in intArrayOf(1, -1)) {
                val a = FloatArray(3)
                a[k] = sign.toFloat()
                val sx = a[0] * right[0] + a[1] * right[1] + a[2] * right[2]
                val sy = a[0] * up[0] + a[1] * up[1] + a[2] * up[2]
                val depth = a[0] * dir[0] + a[1] * dir[1] + a[2] * dir[2]
                val v = views[k * 2 + (if (sign > 0) 0 else 1)]
                out.add(Ball(axisNames[k], axisColors[k], cx + sx * r, cy - sy * r, depth, sign > 0, v[0], v[1]))
            }
        }
        return out.sortedBy { it.depth }
    }

    override fun onDraw(canvas: Canvas) {
        val w = width.toFloat()
        val cx = w / 2f
        val r = 38f * density
        val cy = r + 14f * density

        paint.style = Paint.Style.FILL
        paint.color = Color.argb(70, 60, 60, 60)
        canvas.drawCircle(cx, cy, r + 14f * density, paint)

        balls = computeBalls(cx, cy, r)
        val br = 10.5f * density
        paint.textAlign = Paint.Align.CENTER
        paint.textSize = 11f * density
        paint.typeface = Typeface.DEFAULT_BOLD
        // axis lines from centre
        paint.strokeWidth = 2f * density
        for (b in balls) {
            if (b.positive) {
                paint.color = b.color
                canvas.drawLine(cx, cy, b.x, b.y, paint)
            }
        }
        for (b in balls) {
            if (b.positive) {
                paint.style = Paint.Style.FILL
                paint.color = b.color
                canvas.drawCircle(b.x, b.y, br, paint)
                paint.color = Color.argb(230, 20, 20, 20)
                canvas.drawText(b.label, b.x, b.y + 4f * density, paint)
            } else {
                paint.style = Paint.Style.FILL
                paint.color = Color.argb(170, Color.red(b.color) / 2, Color.green(b.color) / 2, Color.blue(b.color) / 2)
                canvas.drawCircle(b.x, b.y, br * 0.78f, paint)
                paint.style = Paint.Style.STROKE
                paint.strokeWidth = 1.5f * density
                paint.color = b.color
                canvas.drawCircle(b.x, b.y, br * 0.78f, paint)
            }
        }

        // buttons row
        val by = cy + r + 14f * density + 22f * density
        val gap = w / buttons.size
        buttonCenters = FloatArray(buttons.size)
        for ((i, label) in buttons.withIndex()) {
            val bx = gap * (i + 0.5f)
            buttonCenters[i] = bx
            paint.style = Paint.Style.FILL
            paint.color = Color.argb(200, 61, 61, 61)
            canvas.drawCircle(bx, by, 12.5f * density, paint)
            paint.style = Paint.Style.STROKE
            paint.strokeWidth = 1f * density
            paint.color = Color.argb(220, 20, 20, 20)
            canvas.drawCircle(bx, by, 12.5f * density, paint)
            paint.style = Paint.Style.FILL
            paint.color = Color.rgb(230, 230, 230)
            paint.textSize = 12f * density
            canvas.drawText(label, bx, by + 4.5f * density, paint)
        }
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (event.action == MotionEvent.ACTION_DOWN) return true
        if (event.action != MotionEvent.ACTION_UP) return true
        val x = event.x
        val y = event.y
        val r = 38f * density
        val cy = r + 14f * density
        val by = cy + r + 14f * density + 22f * density
        if (y > by - 16f * density) {
            for (i in buttonCenters.indices) {
                if (hypot(x - buttonCenters[i], y - by) < 16f * density) {
                    when (i) {
                        0 -> onZoom(0.84f)
                        1 -> onZoom(1.18f)
                        2 -> onHome()
                        else -> onCamera()
                    }
                    return true
                }
            }
            return true
        }
        var best: Ball? = null
        var bestD = 16f * density
        for (b in balls.reversed()) {
            val d = hypot(x - b.x, y - b.y)
            if (d < bestD) {
                bestD = d
                best = b
            }
        }
        best?.let { onView(it.yaw, it.pitch) }
        return true
    }
}
