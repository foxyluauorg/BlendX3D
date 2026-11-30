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
    SOLID, WIRE, MATPREVIEW
}

/** Small vector icons drawn with Canvas so they stay crisp at every screen size. */
class IconView(context: Context, val kind: IconKind, private val tint: Int = Color.rgb(230, 230, 230)) : View(context) {
    private val p = Paint(Paint.ANTI_ALIAS_FLAG)
    private val path = Path()
    var selectedBg: Int = 0
        set(value) { field = value; invalidate() }

    override fun onDraw(canvas: Canvas) {
        val w = width.toFloat()
        val h = height.toFloat()
        if (selectedBg != 0) {
            p.style = Paint.Style.FILL
            p.color = selectedBg
            canvas.drawRoundRect(RectF(1f, 1f, w - 1f, h - 1f), w * 0.14f, w * 0.14f, p)
        }
        val s = minOf(w, h)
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
        }
    }
}
