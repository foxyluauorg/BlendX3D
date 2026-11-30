package com.blendx3d.studio.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.view.MotionEvent
import android.view.View
import com.blendx3d.studio.material.MaterialNodeGraph
import com.blendx3d.studio.material.ShaderNode
import com.blendx3d.studio.material.ShaderNodeType
import kotlin.math.sqrt

class NodeEditorView(
    context: Context,
    private val graph: MaterialNodeGraph,
    private val onSelectionChanged: (ShaderNode?) -> Unit,
    private val onGraphChanged: () -> Unit
) : View(context) {

    var selectedNodeId: String? = null
        private set

    private var pendingFromNodeId: String? = null
    private var pendingFromSocket: Int = 0
    private var draggingNode: ShaderNode? = null
    private var dragOffX = 0f
    private var dragOffY = 0f

    private val nodeWidth = 230f
    private val headerHeight = 42f
    private val socketStep = 38f
    private val socketRadius = 11f

    private val bgPaint = Paint().apply { color = Color.rgb(22, 23, 27) }
    private val gridPaint = Paint().apply { color = Color.rgb(34, 36, 42); strokeWidth = 1.5f }
    private val cardPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(42, 44, 51) }
    private val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 3f }
    private val headerPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE; textSize = 24f }
    private val socketLabelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(205, 210, 220); textSize = 20f }
    private val socketPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val wirePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.rgb(245, 165, 66)
        style = Paint.Style.STROKE
        strokeWidth = 4.5f
    }

    private fun nodeHeight(node: ShaderNode): Float {
        val rows = maxOf(node.type.inputSockets.size, node.type.outputSockets.size, 1)
        return headerHeight + rows * socketStep + 26f
    }

    private fun inputSocketPos(node: ShaderNode, index: Int): Pair<Float, Float> =
        Pair(node.x, node.y + headerHeight + 24f + index * socketStep)

    private fun outputSocketPos(node: ShaderNode, index: Int): Pair<Float, Float> =
        Pair(node.x + nodeWidth, node.y + headerHeight + 24f + index * socketStep)

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), bgPaint)

        val step = 48f
        var gx = 0f
        while (gx < width) {
            canvas.drawLine(gx, 0f, gx, height.toFloat(), gridPaint)
            gx += step
        }
        var gy = 0f
        while (gy < height) {
            canvas.drawLine(0f, gy, width.toFloat(), gy, gridPaint)
            gy += step
        }

        val path = Path()
        for (conn in graph.connections) {
            val from = graph.nodes.find { it.id == conn.fromNodeId } ?: continue
            val to = graph.nodes.find { it.id == conn.toNodeId } ?: continue
            val (x1, y1) = outputSocketPos(from, conn.fromSocket)
            val (x2, y2) = inputSocketPos(to, conn.toSocket)
            val dx = ((x2 - x1).coerceAtLeast(60f)) * 0.5f
            path.reset()
            path.moveTo(x1, y1)
            path.cubicTo(x1 + dx, y1, x2 - dx, y2, x2, y2)
            canvas.drawPath(path, wirePaint)
        }

        for (node in graph.nodes) {
            val h = nodeHeight(node)
            val rect = RectF(node.x, node.y, node.x + nodeWidth, node.y + h)
            canvas.drawRoundRect(rect, 14f, 14f, cardPaint)

            headerPaint.color = when (node.type) {
                ShaderNodeType.PRINCIPLED_BSDF -> Color.rgb(42, 118, 72)
                ShaderNodeType.MATERIAL_OUTPUT -> Color.rgb(156, 48, 48)
                ShaderNodeType.COLOR_RGB, ShaderNodeType.MIX_COLOR -> Color.rgb(176, 128, 36)
                ShaderNodeType.VALUE -> Color.rgb(74, 108, 168)
                else -> Color.rgb(142, 76, 38)
            }
            val headerRect = RectF(node.x, node.y, node.x + nodeWidth, node.y + headerHeight)
            canvas.drawRoundRect(headerRect, 14f, 14f, headerPaint)
            canvas.drawText(node.type.displayName, node.x + 14f, node.y + 29f, textPaint)

            borderPaint.color = if (node.id == selectedNodeId) UiKit.ACCENT_ORANGE else Color.rgb(75, 78, 88)
            canvas.drawRoundRect(rect, 14f, 14f, borderPaint)

            for (i in node.type.inputSockets.indices) {
                val (sx, sy) = inputSocketPos(node, i)
                socketPaint.color = Color.rgb(120, 190, 255)
                canvas.drawCircle(sx, sy, socketRadius, socketPaint)
                canvas.drawText(node.type.inputSockets[i], sx + 16f, sy + 7f, socketLabelPaint)
            }

            for (i in node.type.outputSockets.indices) {
                val (sx, sy) = outputSocketPos(node, i)
                val isPending = pendingFromNodeId == node.id && pendingFromSocket == i
                socketPaint.color = if (isPending) UiKit.ACCENT_ORANGE else Color.rgb(245, 200, 75)
                canvas.drawCircle(sx, sy, socketRadius, socketPaint)
                val label = node.type.outputSockets[i]
                val tw = socketLabelPaint.measureText(label)
                canvas.drawText(label, sx - tw - 16f, sy + 7f, socketLabelPaint)
            }
        }
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        val x = event.x
        val y = event.y
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                for (node in graph.nodes.reversed()) {
                    for (i in node.type.outputSockets.indices) {
                        val (sx, sy) = outputSocketPos(node, i)
                        if (dist(x, y, sx, sy) < 28f) {
                            pendingFromNodeId = node.id
                            pendingFromSocket = i
                            invalidate()
                            return true
                        }
                    }
                    for (i in node.type.inputSockets.indices) {
                        val (sx, sy) = inputSocketPos(node, i)
                        if (dist(x, y, sx, sy) < 28f) {
                            val fromId = pendingFromNodeId
                            if (fromId != null) {
                                graph.connect(fromId, pendingFromSocket, node.id, i)
                                pendingFromNodeId = null
                                onGraphChanged()
                            } else {
                                graph.disconnectInput(node.id, i)
                                onGraphChanged()
                            }
                            invalidate()
                            return true
                        }
                    }
                    val h = nodeHeight(node)
                    if (x >= node.x && x <= node.x + nodeWidth && y >= node.y && y <= node.y + h) {
                        selectedNodeId = node.id
                        draggingNode = node
                        dragOffX = x - node.x
                        dragOffY = y - node.y
                        onSelectionChanged(node)
                        invalidate()
                        return true
                    }
                }
                pendingFromNodeId = null
                selectedNodeId = null
                onSelectionChanged(null)
                invalidate()
            }
            MotionEvent.ACTION_MOVE -> {
                val dn = draggingNode
                if (dn != null) {
                    dn.x = (x - dragOffX).coerceIn(10f, (width - nodeWidth - 10f).coerceAtLeast(10f))
                    dn.y = (y - dragOffY).coerceIn(10f, (height - nodeHeight(dn) - 10f).coerceAtLeast(10f))
                    invalidate()
                }
            }
            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                draggingNode = null
            }
        }
        return true
    }

    private fun dist(x1: Float, y1: Float, x2: Float, y2: Float): Float {
        val dx = x1 - x2
        val dy = y1 - y2
        return sqrt(dx * dx + dy * dy)
    }
}
