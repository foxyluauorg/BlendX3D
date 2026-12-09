package com.blendx3d.studio.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.view.MotionEvent
import android.view.View
import com.blendx3d.studio.engine.Scene

/** Blender-style timeline: frame ruler, keyframe diamonds for the active object and a blue playhead. */
class TimelineView(
    context: Context,
    private val scene: Scene,
    private val lock: Any,
    private val onFrame: (Int) -> Unit
) : View(context) {
    private val p = Paint(Paint.ANTI_ALIAS_FLAG)
    private val path = Path()
    private val density = resources.displayMetrics.density * UiKit.uiScale

    private fun frameToX(frame: Int, start: Int, end: Int): Float {
        val pad = 14f * density
        val span = (end - start).coerceAtLeast(1)
        return pad + (frame - start).toFloat() / span * (width - 2f * pad)
    }

    private fun xToFrame(x: Float, start: Int, end: Int): Int {
        val pad = 14f * density
        val span = (end - start).coerceAtLeast(1)
        val t = ((x - pad) / (width - 2f * pad)).coerceIn(0f, 1f)
        return start + Math.round(t * span)
    }

    override fun onDraw(canvas: Canvas) {
        val w = width.toFloat()
        val h = height.toFloat()
        var start = 1
        var end = 120
        var cur = 1
        val keys = ArrayList<Int>()
        synchronized(lock) {
            start = scene.startFrame
            end = scene.endFrame
            cur = scene.currentFrame
            scene.activeObject()?.keyframes?.keys?.let { keys.addAll(it) }
        }
        p.style = Paint.Style.FILL
        p.color = UiKit.BG_ROOT
        canvas.drawRect(0f, 0f, w, h, p)
        val rulerH = 16f * density
        p.color = UiKit.BG_HEADER
        canvas.drawRect(0f, 0f, w, rulerH, p)

        val span = (end - start).coerceAtLeast(1)
        val pxPerFrame = (w - 28f * density) / span
        val steps = intArrayOf(1, 2, 5, 10, 20, 25, 50, 100)
        var step = steps.last()
        for (s in steps) {
            if (s * pxPerFrame >= 34f * density) { step = s; break }
        }
        p.textSize = 9f * density
        p.textAlign = Paint.Align.CENTER
        var f = start
        while (f <= end) {
            val x = frameToX(f, start, end)
            if ((f - start) % step == 0) {
                p.color = Color.argb(150, 160, 160, 160)
                p.strokeWidth = 1f
                canvas.drawLine(x, rulerH - 5f * density, x, h, p)
                p.color = UiKit.TEXT_MUTED
                canvas.drawText(f.toString(), x, rulerH - 6f * density, p)
            }
            f++
        }

        // keyframes
        for (k in keys) {
            if (k < start || k > end) continue
            val x = frameToX(k, start, end)
            val cy = rulerH + (h - rulerH) / 2f
            val r = 5.5f * density
            path.reset()
            path.moveTo(x, cy - r); path.lineTo(x + r, cy); path.lineTo(x, cy + r); path.lineTo(x - r, cy); path.close()
            p.style = Paint.Style.FILL
            p.color = Color.rgb(255, 190, 50)
            canvas.drawPath(path, p)
            p.style = Paint.Style.STROKE
            p.strokeWidth = 1f * density
            p.color = Color.rgb(40, 30, 10)
            canvas.drawPath(path, p)
        }

        // playhead
        val px = frameToX(cur, start, end)
        p.style = Paint.Style.FILL
        p.color = UiKit.ACCENT_BLUE
        canvas.drawRect(px - 1f * density, 0f, px + 1f * density, h, p)
        val label = cur.toString()
        p.textSize = 9.5f * density
        val tw = p.measureText(label) + 10f * density
        canvas.drawRoundRect(RectF(px - tw / 2f, 0f, px + tw / 2f, rulerH), 3f * density, 3f * density, p)
        p.color = Color.WHITE
        canvas.drawText(label, px, rulerH - 4f * density, p)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.action) {
            MotionEvent.ACTION_DOWN, MotionEvent.ACTION_MOVE -> {
                parent?.requestDisallowInterceptTouchEvent(true)
                var start = 1
                var end = 120
                synchronized(lock) { start = scene.startFrame; end = scene.endFrame }
                onFrame(xToFrame(event.x, start, end))
                return true
            }
        }
        return true
    }
}
