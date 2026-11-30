package com.blendx3d.studio.material

import com.blendx3d.studio.engine.Vec3

enum class ShaderNodeType(
    val displayName: String,
    val inputSockets: List<String>,
    val outputSockets: List<String>
) {
    COLOR_RGB("Color RGB", emptyList(), listOf("Color")),
    VALUE("Value", emptyList(), listOf("Value")),
    TEX_CHECKER("Checker Tex", listOf("Color1", "Color2"), listOf("Color")),
    TEX_NOISE("Noise Tex", listOf("Color1", "Color2"), listOf("Color")),
    TEX_BRICK("Brick Tex", listOf("Color1", "Color2"), listOf("Color")),
    TEX_WOOD("Wood Tex", listOf("Color1", "Color2"), listOf("Color")),
    MIX_COLOR("Mix Color", listOf("Color1", "Color2", "Fac"), listOf("Color")),
    PRINCIPLED_BSDF("Principled BSDF", listOf("Base Color", "Metallic", "Roughness", "Emission"), listOf("BSDF")),
    MATERIAL_OUTPUT("Material Output", listOf("Surface"), emptyList())
}

data class ShaderNode(
    val id: String,
    val type: ShaderNodeType,
    var x: Float,
    var y: Float,
    var color: Vec3 = Vec3(0.76f, 0.79f, 0.85f),
    var colorB: Vec3 = Vec3(0.24f, 0.27f, 0.34f),
    var scalar: Float = 0.5f,
    var scale: Float = 4.0f
) {
    fun deepCopy(): ShaderNode = ShaderNode(
        id = id,
        type = type,
        x = x,
        y = y,
        color = color.copyVec(),
        colorB = colorB.copyVec(),
        scalar = scalar,
        scale = scale
    )
}

data class NodeConnection(
    val fromNodeId: String,
    val fromSocket: Int,
    val toNodeId: String,
    val toSocket: Int
)

class MaterialNodeGraph(
    val nodes: MutableList<ShaderNode> = mutableListOf(),
    val connections: MutableList<NodeConnection> = mutableListOf()
) {
    fun deepCopy(): MaterialNodeGraph = MaterialNodeGraph(
        nodes = nodes.map { it.deepCopy() }.toMutableList(),
        connections = connections.map { it.copy() }.toMutableList()
    )

    fun connect(fromId: String, fromSocket: Int, toId: String, toSocket: Int) {
        if (fromId == toId) return
        connections.removeAll { it.toNodeId == toId && it.toSocket == toSocket }
        connections.add(NodeConnection(fromId, fromSocket, toId, toSocket))
    }

    fun disconnectInput(toId: String, toSocket: Int) {
        connections.removeAll { it.toNodeId == toId && it.toSocket == toSocket }
    }

    fun compileToMaterial(material: PbrMaterial) {
        val bsdf = nodes.find { it.type == ShaderNodeType.PRINCIPLED_BSDF } ?: return
        val baseConn = connections.find { it.toNodeId == bsdf.id && it.toSocket == 0 }
        if (baseConn != null) {
            val src = nodes.find { it.id == baseConn.fromNodeId }
            if (src != null) {
                applyColorSource(src, material)
            }
        } else {
            material.baseColor = bsdf.color.copyVec()
            material.textureType = ProceduralTextureType.NONE
        }

        val metalConn = connections.find { it.toNodeId == bsdf.id && it.toSocket == 1 }
        if (metalConn != null) {
            val src = nodes.find { it.id == metalConn.fromNodeId }
            if (src != null) material.metallic = src.scalar.coerceIn(0f, 1f)
        }

        val roughConn = connections.find { it.toNodeId == bsdf.id && it.toSocket == 2 }
        if (roughConn != null) {
            val src = nodes.find { it.id == roughConn.fromNodeId }
            if (src != null) material.roughness = src.scalar.coerceIn(0.04f, 1f)
        }

        val emitConn = connections.find { it.toNodeId == bsdf.id && it.toSocket == 3 }
        if (emitConn != null) {
            val src = nodes.find { it.id == emitConn.fromNodeId }
            if (src != null) {
                material.emissionColor = src.color.copyVec()
                material.emissionStrength = src.scalar.coerceIn(0f, 3f)
            }
        }
        material.markTextureDirty()
    }

    private fun resolveColorInput(nodeId: String, socket: Int, fallback: Vec3): Vec3 {
        val conn = connections.find { it.toNodeId == nodeId && it.toSocket == socket } ?: return fallback
        val src = nodes.find { it.id == conn.fromNodeId } ?: return fallback
        return src.color.copyVec()
    }

    private fun applyColorSource(src: ShaderNode, material: PbrMaterial) {
        when (src.type) {
            ShaderNodeType.COLOR_RGB -> {
                material.baseColor = src.color.copyVec()
                material.textureType = ProceduralTextureType.NONE
            }
            ShaderNodeType.TEX_CHECKER -> {
                material.baseColor = resolveColorInput(src.id, 0, src.color)
                material.secondaryColor = resolveColorInput(src.id, 1, src.colorB)
                material.textureType = ProceduralTextureType.CHECKER
                material.textureScale = src.scale.coerceIn(1f, 20f)
            }
            ShaderNodeType.TEX_NOISE -> {
                material.baseColor = resolveColorInput(src.id, 0, src.color)
                material.secondaryColor = resolveColorInput(src.id, 1, src.colorB)
                material.textureType = ProceduralTextureType.NOISE
                material.textureScale = src.scale.coerceIn(1f, 20f)
            }
            ShaderNodeType.TEX_BRICK -> {
                material.baseColor = resolveColorInput(src.id, 0, src.color)
                material.secondaryColor = resolveColorInput(src.id, 1, src.colorB)
                material.textureType = ProceduralTextureType.BRICK
                material.textureScale = src.scale.coerceIn(1f, 20f)
            }
            ShaderNodeType.TEX_WOOD -> {
                material.baseColor = resolveColorInput(src.id, 0, src.color)
                material.secondaryColor = resolveColorInput(src.id, 1, src.colorB)
                material.textureType = ProceduralTextureType.WOOD
                material.textureScale = src.scale.coerceIn(1f, 20f)
            }
            ShaderNodeType.MIX_COLOR -> {
                val c1 = resolveColorInput(src.id, 0, src.color)
                val c2 = resolveColorInput(src.id, 1, src.colorB)
                material.baseColor = c1.lerp(c2, src.scalar.coerceIn(0f, 1f))
                material.textureType = ProceduralTextureType.NONE
            }
            else -> {
                material.baseColor = src.color.copyVec()
            }
        }
    }

    companion object {
        fun createDefault(): MaterialNodeGraph {
            val colorNode = ShaderNode("n_color", ShaderNodeType.COLOR_RGB, 60f, 120f, Vec3(0.76f, 0.79f, 0.85f))
            val roughNode = ShaderNode("n_rough", ShaderNodeType.VALUE, 60f, 340f, scalar = 0.45f)
            val bsdfNode = ShaderNode("n_bsdf", ShaderNodeType.PRINCIPLED_BSDF, 360f, 140f)
            val outNode = ShaderNode("n_out", ShaderNodeType.MATERIAL_OUTPUT, 680f, 180f)
            val conns = mutableListOf(
                NodeConnection("n_color", 0, "n_bsdf", 0),
                NodeConnection("n_rough", 0, "n_bsdf", 2),
                NodeConnection("n_bsdf", 0, "n_out", 0)
            )
            return MaterialNodeGraph(mutableListOf(colorNode, roughNode, bsdfNode, outNode), conns)
        }
    }
}
