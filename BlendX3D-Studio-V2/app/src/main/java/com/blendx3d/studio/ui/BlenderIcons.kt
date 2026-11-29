package com.blendx3d.studio.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.view.View
import kotlin.math.cos
import kotlin.math.sin

enum class IconKind {
    SELECT, CURSOR, MOVE, ROTATE, SCALE,
    OBJECT, MODIFIER, MATERIAL, PHYSICS, RENDER, MESH,
    SOLID, WIRE, MATPREVIEW,
    // Selection-mode buttons (Set / Extend / Subtract / Inverse / Intersect)
    SEL_SET, SEL_EXTEND, SEL_SUBTRACT, SEL_DIFFERENCE, SEL_INTERSECT,
    // Viewport quick bar (Wireframe / Smooth-Flat / Grid / Frame / Home)
    VP_WIRECUBE, VP_SHADE, VP_GRID, VP_FRAME, VP_HOME,
    // HUD card controls
    CHEVRON_LEFT, CHEVRON_RIGHT, GRIP
}

/** Small vector icons drawn with Canvas so they stay crisp at every screen size. */
class IconView(context: Context, val kind: IconKind, private val tint: Int = Color.rgb(230, 230, 230)) : View(context) {
    private val p = Paint(Paint.ANTI_ALIAS_FLAG)
    private val path = Path()
    var selectedBg: Int = 0
        set(value) { field = value; invalidate() }

    /** Fraction of the view size kept empty around the glyph (0 = glyph fills the view). */
    var iconInset: Float = 0f
        set(value) { field = value; invalidate() }

    /** Background corner radius in px; 0 keeps the default proportional radius. */
    var cornerPx: Float = 0f
        set(value) { field = value; invalidate() }

    override fun onDraw(canvas: Canvas) {
        val w = width.toFloat()
        val h = height.toFloat()
        if (selectedBg != 0) {
            p.style = Paint.Style.FILL
            p.color = selectedBg
            val r = if (cornerPx > 0f) cornerPx else w * 0.14f
            canvas.drawRoundRect(RectF(1f, 1f, w - 1f, h - 1f), r, r, p)
        }
        val s = minOf(w, h) * (1f - 2f * iconInset)
        val ox = (w - s) / 2f
        val oy = (h - s) / 2f
        canvas.save()
        canvas.translate(ox, oy)
        canvas.scale(s, s)
        drawIcon(canvas)
        canvas.restore()
    }

    private fun stroke(width: Float, color: Int = tint) {
        p.style = Paint.Style.STROKE
        p.strokeWidth = width
        p.strokeCap = Paint.Cap.ROUND
        p.strokeJoin = Paint.Join.ROUND
        p.color = color
        p.pathEffect = null
    }

    private fun dash() {
        p.pathEffect = DashPathEffect(floatArrayOf(0.12f, 0.08f), 0f)
    }

    private fun fill(color: Int = tint) {
        p.style = Paint.Style.FILL
        p.color = color
        p.pathEffect = null
    }

    private fun arrow(c: Canvas, x1: Float, y1: Float, x2: Float, y2: Float) {
        c.drawLine(x1, y1, x2, y2, p)
        val ang = Math.atan2((y2 - y1).toDouble(), (x2 - x1).toDouble())
        val len = 0.13f
        for (side in intArrayOf(-1, 1)) {
            val a = ang + Math.PI - side * 0.55
            c.drawLine(x2, y2, x2 + (cos(a) * len).toFloat(), y2 + (sin(a) * len).toFloat(), p)
        }
    }

    private fun drawIcon(c: Canvas) {
        val orange = Color.rgb(232, 125, 13)
        when (kind) {
            IconKind.SELECT -> {
                stroke(0.07f)
                p.pathEffect = DashPathEffect(floatArrayOf(0.12f, 0.08f), 0f)
                c.drawRect(0.16f, 0.16f, 0.72f, 0.72f, p)
                p.pathEffect = null
                fill()
                path.reset()
                path.moveTo(0.46f, 0.46f); path.lineTo(0.9f, 0.62f); path.lineTo(0.7f, 0.7f); path.lineTo(0.62f, 0.9f); path.close()
                c.drawPath(path, p)
            }
            IconKind.CURSOR -> {
                stroke(0.07f, Color.rgb(240, 240, 240))
                c.drawCircle(0.5f, 0.5f, 0.24f, p)
                stroke(0.07f, Color.rgb(220, 60, 60))
                c.drawLine(0.5f, 0.12f, 0.5f, 0.32f, p); c.drawLine(0.5f, 0.68f, 0.5f, 0.88f, p)
                c.drawLine(0.12f, 0.5f, 0.32f, 0.5f, p); c.drawLine(0.68f, 0.5f, 0.88f, 0.5f, p)
            }
            IconKind.MOVE -> {
                stroke(0.07f)
                arrow(c, 0.5f, 0.5f, 0.5f, 0.1f); arrow(c, 0.5f, 0.5f, 0.5f, 0.9f)
                arrow(c, 0.5f, 0.5f, 0.1f, 0.5f); arrow(c, 0.5f, 0.5f, 0.9f, 0.5f)
            }
            IconKind.ROTATE -> {
                stroke(0.08f)
                c.drawArc(RectF(0.16f, 0.16f, 0.84f, 0.84f), 200f, 280f, false, p)
                fill()
                path.reset()
                path.moveTo(0.28f, 0.2f); path.lineTo(0.52f, 0.14f); path.lineTo(0.38f, 0.38f); path.close()
                c.drawPath(path, p)
            }
            IconKind.SCALE -> {
                stroke(0.07f)
                c.drawRect(0.14f, 0.38f, 0.62f, 0.86f, p)
                stroke(0.07f, orange)
                arrow(c, 0.4f, 0.6f, 0.88f, 0.12f)
            }
            IconKind.OBJECT -> {
                stroke(0.08f, orange)
                c.drawRect(0.2f, 0.2f, 0.8f, 0.8f, p)
                fill(orange)
                c.drawCircle(0.5f, 0.5f, 0.1f, p)
            }
            IconKind.MODIFIER -> {
                stroke(0.1f, Color.rgb(110, 170, 240))
                c.drawLine(0.22f, 0.8f, 0.62f, 0.4f, p)
                stroke(0.09f, Color.rgb(110, 170, 240))
                c.drawArc(RectF(0.5f, 0.1f, 0.9f, 0.5f), 120f, 280f, false, p)
            }
            IconKind.MATERIAL -> {
                fill(Color.rgb(200, 90, 90))
                c.drawCircle(0.5f, 0.5f, 0.34f, p)
                fill(Color.argb(120, 255, 255, 255))
                c.drawCircle(0.4f, 0.4f, 0.1f, p)
            }
            IconKind.PHYSICS -> {
                stroke(0.07f, Color.rgb(110, 170, 240))
                c.drawOval(RectF(0.1f, 0.28f, 0.9f, 0.72f), p)
                fill(Color.rgb(110, 170, 240))
                c.drawCircle(0.5f, 0.5f, 0.12f, p)
            }
            IconKind.RENDER -> {
                stroke(0.08f)
                c.drawRoundRect(RectF(0.1f, 0.28f, 0.9f, 0.78f), 0.08f, 0.08f, p)
                c.drawCircle(0.5f, 0.53f, 0.14f, p)
                c.drawLine(0.3f, 0.28f, 0.38f, 0.16f, p); c.drawLine(0.38f, 0.16f, 0.62f, 0.16f, p); c.drawLine(0.62f, 0.16f, 0.7f, 0.28f, p)
            }
            IconKind.MESH -> {
                val green = Color.rgb(120, 200, 90)
                stroke(0.07f, green)
                path.reset()
                path.moveTo(0.5f, 0.12f); path.lineTo(0.88f, 0.82f); path.lineTo(0.12f, 0.82f); path.close()
                c.drawPath(path, p)
                fill(green)
                c.drawCircle(0.5f, 0.12f, 0.07f, p); c.drawCircle(0.88f, 0.82f, 0.07f, p); c.drawCircle(0.12f, 0.82f, 0.07f, p)
            }
            IconKind.SOLID -> {
                fill(Color.rgb(200, 200, 200))
                c.drawCircle(0.5f, 0.5f, 0.34f, p)
                fill(Color.argb(110, 0, 0, 0))
                c.drawArc(RectF(0.16f, 0.16f, 0.84f, 0.84f), -60f, 180f, true, p)
            }
            IconKind.WIRE -> {
                stroke(0.06f)
                c.drawCircle(0.5f, 0.5f, 0.34f, p)
                c.drawOval(RectF(0.3f, 0.16f, 0.7f, 0.84f), p)
                c.drawLine(0.16f, 0.5f, 0.84f, 0.5f, p)
            }
            IconKind.MATPREVIEW -> {
                fill(Color.rgb(200, 90, 90))
                c.drawCircle(0.5f, 0.5f, 0.34f, p)
                fill(Color.argb(130, 255, 255, 255))
                c.drawCircle(0.4f, 0.38f, 0.1f, p)
                stroke(0.05f, Color.rgb(230, 230, 230))
                c.drawCircle(0.5f, 0.5f, 0.34f, p)
            }
            IconKind.SEL_SET -> {
                stroke(0.075f); dash()
                c.drawRect(0.12f, 0.12f, 0.88f, 0.88f, p)
                fill(); c.drawRect(0.3f, 0.3f, 0.7f, 0.7f, p)
            }
            IconKind.SEL_EXTEND -> {
                fill(Color.argb(140, 230, 230, 230)); c.drawRect(0.1f, 0.1f, 0.62f, 0.62f, p)
                fill(); c.drawRect(0.38f, 0.38f, 0.9f, 0.9f, p)
            }
            IconKind.SEL_SUBTRACT -> {
                fill(Color.argb(140, 230, 230, 230)); c.drawRect(0.1f, 0.1f, 0.62f, 0.62f, p)
                stroke(0.075f); dash()
                c.drawRect(0.38f, 0.38f, 0.9f, 0.9f, p)
            }
            IconKind.SEL_DIFFERENCE -> {
                stroke(0.075f)
                c.drawRect(0.1f, 0.1f, 0.62f, 0.62f, p)
                c.drawRect(0.38f, 0.38f, 0.9f, 0.9f, p)
                fill(); c.drawRect(0.38f, 0.38f, 0.62f, 0.62f, p)
            }
            IconKind.SEL_INTERSECT -> {
                stroke(0.075f); dash()
                c.drawRect(0.1f, 0.1f, 0.62f, 0.62f, p)
                c.drawRect(0.38f, 0.38f, 0.9f, 0.9f, p)
                fill(); c.drawRect(0.38f, 0.38f, 0.62f, 0.62f, p)
            }
            IconKind.VP_WIRECUBE -> {
                stroke(0.07f)
                path.reset()
                path.moveTo(0.5f, 0.125f); path.lineTo(0.833f, 0.3125f); path.lineTo(0.833f, 0.6875f)
                path.lineTo(0.5f, 0.875f); path.lineTo(0.167f, 0.6875f); path.lineTo(0.167f, 0.3125f); path.close()
                c.drawPath(path, p)
                dash()
                c.drawLine(0.5f, 0.5f, 0.167f, 0.3125f, p)
                c.drawLine(0.5f, 0.5f, 0.833f, 0.3125f, p)
                c.drawLine(0.5f, 0.5f, 0.5f, 0.875f, p)
            }
            IconKind.VP_SHADE -> {
                stroke(0.07f)
                c.drawCircle(0.5f, 0.5f, 0.36f, p)
                fill()
                c.drawArc(RectF(0.14f, 0.14f, 0.86f, 0.86f), -90f, 180f, true, p)
            }
            IconKind.VP_GRID -> {
                stroke(0.07f)
                c.drawRoundRect(RectF(0.14f, 0.14f, 0.86f, 0.86f), 0.06f, 0.06f, p)
                c.drawLine(0.38f, 0.14f, 0.38f, 0.86f, p); c.drawLine(0.62f, 0.14f, 0.62f, 0.86f, p)
                c.drawLine(0.14f, 0.38f, 0.86f, 0.38f, p); c.drawLine(0.14f, 0.62f, 0.86f, 0.62f, p)
            }
            IconKind.VP_FRAME -> {
                stroke(0.07f)
                val a = 0.14f; val b = 0.86f; val l = 0.24f
                c.drawLine(a, a + l, a, a, p); c.drawLine(a, a, a + l, a, p)
                c.drawLine(b - l, a, b, a, p); c.drawLine(b, a, b, a + l, p)
                c.drawLine(a, b - l, a, b, p); c.drawLine(a, b, a + l, b, p)
                c.drawLine(b - l, b, b, b, p); c.drawLine(b, b - l, b, b, p)
                c.drawCircle(0.5f, 0.5f, 0.11f, p)
            }
            IconKind.VP_HOME -> {
                stroke(0.07f)
                path.reset()
                path.moveTo(0.12f, 0.5f); path.lineTo(0.5f, 0.15f); path.lineTo(0.88f, 0.5f)
                c.drawPath(path, p)
                path.reset()
                path.moveTo(0.24f, 0.42f); path.lineTo(0.24f, 0.86f); path.lineTo(0.42f, 0.86f); path.lineTo(0.42f, 0.62f)
                path.lineTo(0.58f, 0.62f); path.lineTo(0.58f, 0.86f); path.lineTo(0.76f, 0.86f); path.lineTo(0.76f, 0.42f)
                c.drawPath(path, p)
            }
            IconKind.CHEVRON_LEFT -> {
                stroke(0.1f)
                path.reset()
                path.moveTo(0.62f, 0.2f); path.lineTo(0.36f, 0.5f); path.lineTo(0.62f, 0.8f)
                c.drawPath(path, p)
            }
            IconKind.CHEVRON_RIGHT -> {
                stroke(0.1f)
                path.reset()
                path.moveTo(0.38f, 0.2f); path.lineTo(0.64f, 0.5f); path.lineTo(0.38f, 0.8f)
                c.drawPath(path, p)
            }
            IconKind.GRIP -> {
                stroke(0.1f)
                c.drawLine(0.9f, 0.35f, 0.35f, 0.9f, p)
                c.drawLine(0.9f, 0.62f, 0.62f, 0.9f, p)
            }
        }
    }
}
