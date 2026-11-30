package com.blendx3d.studio.render

import android.opengl.GLES20
import com.blendx3d.studio.engine.GizmoAxis
import com.blendx3d.studio.engine.Math3D
import com.blendx3d.studio.engine.StudioTool
import com.blendx3d.studio.engine.Vec3
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

class GizmoRenderer {
    private val axisLen = 1.35f

    fun drawTransformGizmo(
        lineProgram: Int,
        mvpLoc: Int,
        colorLoc: Int,
        posLoc: Int,
        vpMatrix: FloatArray,
        origin: Vec3,
        tool: StudioTool,
        highlightedAxis: GizmoAxis,
        scaleFactor: Float,
        axes: Array<Vec3>? = null
    ) {
        if (tool != StudioTool.MOVE && tool != StudioTool.ROTATE && tool != StudioTool.SCALE) return

        val model: FloatArray
        if (axes != null && axes.size == 3) {
            model = FloatArray(16)
            model[0] = axes[0].x * scaleFactor; model[1] = axes[0].y * scaleFactor; model[2] = axes[0].z * scaleFactor
            model[4] = axes[1].x * scaleFactor; model[5] = axes[1].y * scaleFactor; model[6] = axes[1].z * scaleFactor
            model[8] = axes[2].x * scaleFactor; model[9] = axes[2].y * scaleFactor; model[10] = axes[2].z * scaleFactor
            model[12] = origin.x; model[13] = origin.y; model[14] = origin.z; model[15] = 1f
        } else {
            model = Math3D.composeMatrix(origin, Vec3(), Vec3(scaleFactor, scaleFactor, scaleFactor))
        }
        val mvp = Math3D.multiplyMat4(vpMatrix, model)
        GLES20.glUseProgram(lineProgram)
        GLES20.glUniformMatrix4fv(mvpLoc, 1, false, mvp, 0)
        GLES20.glDisable(GLES20.GL_DEPTH_TEST)
        GLES20.glLineWidth(4.5f)

        val hot = floatArrayOf(1f, 0.78f, 0.15f, 1f)
        val colX = if (highlightedAxis == GizmoAxis.X) hot else floatArrayOf(0.95f, 0.24f, 0.24f, 1f)
        val colY = if (highlightedAxis == GizmoAxis.Y) hot else floatArrayOf(0.26f, 0.88f, 0.34f, 1f)
        val colZ = if (highlightedAxis == GizmoAxis.Z) hot else floatArrayOf(0.26f, 0.56f, 0.98f, 1f)
        val cols = arrayOf(colX, colY, colZ)

        when (tool) {
            StudioTool.MOVE -> {
                for (k in 0 until 3) drawLineArray(posLoc, colorLoc, arrowLines(k), cols[k])
            }
            StudioTool.ROTATE -> {
                for (k in 0 until 3) drawCircle(posLoc, colorLoc, k, axisLen * 0.85f, cols[k])
            }
            StudioTool.SCALE -> {
                for (k in 0 until 3) drawLineArray(posLoc, colorLoc, cubeHandleLines(k), cols[k])
                val centerCol = if (highlightedAxis == GizmoAxis.ALL) hot else floatArrayOf(0.92f, 0.92f, 0.92f, 1f)
                drawLineArray(posLoc, colorLoc, cubeLines(0f, 0f, 0f, 0.13f), centerCol)
            }
            else -> {}
        }

        GLES20.glLineWidth(1.5f)
        GLES20.glEnable(GLES20.GL_DEPTH_TEST)
    }

    /** Maps (along, p, q) to xyz where "along" runs on axis k. */
    private fun mapPoint(k: Int, a: Float, p: Float, q: Float): FloatArray = when (k) {
        0 -> floatArrayOf(a, p, q)
        1 -> floatArrayOf(q, a, p)
        else -> floatArrayOf(p, q, a)
    }

    private fun arrowLines(k: Int): FloatArray {
        val out = ArrayList<Float>()
        fun seg(a: FloatArray, b: FloatArray) { for (v in a) out.add(v); for (v in b) out.add(v) }
        val tip = mapPoint(k, axisLen, 0f, 0f)
        val headStart = axisLen - 0.28f
        val r = 0.09f
        seg(mapPoint(k, 0f, 0f, 0f), mapPoint(k, headStart, 0f, 0f))
        val corners = arrayOf(
            mapPoint(k, headStart, r, 0f), mapPoint(k, headStart, 0f, r),
            mapPoint(k, headStart, -r, 0f), mapPoint(k, headStart, 0f, -r)
        )
        for (i in corners.indices) {
            seg(tip, corners[i])
            seg(corners[i], corners[(i + 1) % corners.size])
        }
        return out.toFloatArray()
    }

    private fun cubeLines(cx: Float, cy: Float, cz: Float, b: Float): FloatArray {
        val c = Array(8) { i ->
            floatArrayOf(
                cx + if (i and 1 == 0) -b else b,
                cy + if (i and 2 == 0) -b else b,
                cz + if (i and 4 == 0) -b else b
            )
        }
        val edges = intArrayOf(0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7)
        val out = FloatArray(edges.size * 3)
        for (i in edges.indices) {
            out[i * 3] = c[edges[i]][0]
            out[i * 3 + 1] = c[edges[i]][1]
            out[i * 3 + 2] = c[edges[i]][2]
        }
        return out
    }

    private fun cubeHandleLines(k: Int): FloatArray {
        val shaft = mapPoint(k, 0f, 0f, 0f) + mapPoint(k, axisLen - 0.11f, 0f, 0f)
        val tip = mapPoint(k, axisLen, 0f, 0f)
        return shaft + cubeLines(tip[0], tip[1], tip[2], 0.11f)
    }

    fun drawCursor3D(
        lineProgram: Int,
        mvpLoc: Int,
        colorLoc: Int,
        posLoc: Int,
        vpMatrix: FloatArray,
        cursor: Vec3
    ) {
        val r = 0.25f
        val model = Math3D.composeMatrix(cursor, Vec3(), Vec3(1f, 1f, 1f))
        val mvp = Math3D.multiplyMat4(vpMatrix, model)
        GLES20.glUseProgram(lineProgram)
        GLES20.glUniformMatrix4fv(mvpLoc, 1, false, mvp, 0)
        GLES20.glLineWidth(2.5f)
        drawLineArray(posLoc, colorLoc, floatArrayOf(
            -r, 0f, 0f, r, 0f, 0f,
            0f, -r, 0f, 0f, r, 0f,
            0f, 0f, -r, 0f, 0f, r
        ), floatArrayOf(1f, 0.35f, 0.35f, 1f))
    }

    fun drawLightIcon(
        lineProgram: Int,
        mvpLoc: Int,
        colorLoc: Int,
        posLoc: Int,
        vpMatrix: FloatArray,
        worldPos: Vec3,
        selected: Boolean
    ) {
        val r = 0.35f
        val model = Math3D.composeMatrix(worldPos, Vec3(), Vec3(1f, 1f, 1f))
        val mvp = Math3D.multiplyMat4(vpMatrix, model)
        GLES20.glUseProgram(lineProgram)
        GLES20.glUniformMatrix4fv(mvpLoc, 1, false, mvp, 0)
        val col = if (selected) floatArrayOf(1f, 0.56f, 0.14f, 1f) else floatArrayOf(1f, 0.90f, 0.35f, 1f)
        GLES20.glLineWidth(if (selected) 3.5f else 2f)
        drawLineArray(posLoc, colorLoc, floatArrayOf(
            -r, 0f, 0f, r, 0f, 0f,
            0f, -r, 0f, 0f, r, 0f,
            0f, 0f, -r, 0f, 0f, r,
            -r * 0.7f, -r * 0.7f, 0f, r * 0.7f, r * 0.7f, 0f,
            -r * 0.7f, r * 0.7f, 0f, r * 0.7f, -r * 0.7f, 0f
        ), col)
    }

    fun drawCameraIcon(
        lineProgram: Int,
        mvpLoc: Int,
        colorLoc: Int,
        posLoc: Int,
        vpMatrix: FloatArray,
        worldMat: FloatArray,
        selected: Boolean
    ) {
        val mvp = Math3D.multiplyMat4(vpMatrix, worldMat)
        GLES20.glUseProgram(lineProgram)
        GLES20.glUniformMatrix4fv(mvpLoc, 1, false, mvp, 0)
        val col = if (selected) floatArrayOf(1f, 0.56f, 0.14f, 1f) else floatArrayOf(0.75f, 0.85f, 1f, 1f)
        GLES20.glLineWidth(if (selected) 3.5f else 2f)
        val w = 0.45f; val h = 0.30f; val d = -0.8f
        drawLineArray(posLoc, colorLoc, floatArrayOf(
            0f, 0f, 0f, -w, -h, d,
            0f, 0f, 0f, w, -h, d,
            0f, 0f, 0f, w, h, d,
            0f, 0f, 0f, -w, h, d,
            -w, -h, d, w, -h, d,
            w, -h, d, w, h, d,
            w, h, d, -w, h, d,
            -w, h, d, -w, -h, d
        ), col)
    }

    private fun drawCircle(posLoc: Int, colorLoc: Int, axis: Int, radius: Float, color: FloatArray) {
        val segs = 36
        val coords = FloatArray(segs * 6)
        for (i in 0 until segs) {
            val a0 = (i.toFloat() / segs) * (2.0 * PI).toFloat()
            val a1 = ((i + 1).toFloat() / segs) * (2.0 * PI).toFloat()
            val c0 = cos(a0) * radius; val s0 = sin(a0) * radius
            val c1 = cos(a1) * radius; val s1 = sin(a1) * radius
            val idx = i * 6
            when (axis) {
                0 -> {
                    coords[idx] = 0f; coords[idx + 1] = c0; coords[idx + 2] = s0
                    coords[idx + 3] = 0f; coords[idx + 4] = c1; coords[idx + 5] = s1
                }
                1 -> {
                    coords[idx] = c0; coords[idx + 1] = 0f; coords[idx + 2] = s0
                    coords[idx + 3] = c1; coords[idx + 4] = 0f; coords[idx + 5] = s1
                }
                else -> {
                    coords[idx] = c0; coords[idx + 1] = s0; coords[idx + 2] = 0f
                    coords[idx + 3] = c1; coords[idx + 4] = s1; coords[idx + 5] = 0f
                }
            }
        }
        drawLineArray(posLoc, colorLoc, coords, color)
    }

    private fun drawLineArray(posLoc: Int, colorLoc: Int, data: FloatArray, color: FloatArray) {
        val buf = toFloatBuffer(data)
        GLES20.glUniform4fv(colorLoc, 1, color, 0)
        GLES20.glEnableVertexAttribArray(posLoc)
        GLES20.glVertexAttribPointer(posLoc, 3, GLES20.GL_FLOAT, false, 0, buf)
        GLES20.glDrawArrays(GLES20.GL_LINES, 0, data.size / 3)
        GLES20.glDisableVertexAttribArray(posLoc)
    }

    private fun toFloatBuffer(arr: FloatArray): FloatBuffer =
        ByteBuffer.allocateDirect(arr.size * 4).order(ByteOrder.nativeOrder()).asFloatBuffer().apply {
            put(arr)
            position(0)
        }
}
