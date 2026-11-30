package com.blendx3d.studio.io

import android.util.Base64
import com.blendx3d.studio.engine.Math3D
import com.blendx3d.studio.engine.Scene
import com.blendx3d.studio.engine.SceneObject
import com.blendx3d.studio.engine.SceneObjectType
import com.blendx3d.studio.engine.Vec2
import com.blendx3d.studio.engine.Vec3
import com.blendx3d.studio.mesh.EditableMesh
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.Locale

enum class MeshFileFormat(val ext: String, val label: String) {
    OBJ("obj", "Wavefront OBJ (.obj)"),
    STL("stl", "Stereolithography (.stl)"),
    PLY("ply", "Polygon File (.ply)"),
    GLTF("gltf", "glTF 2.0 JSON (.gltf)"),
    GLB("glb", "glTF 2.0 Binary (.glb)"),
    FBX("fbx", "Autodesk FBX ASCII (.fbx)"),
    DAE("dae", "COLLADA (.dae)")
}

object MeshFormatIO {

    fun exportScene(scene: Scene, format: MeshFileFormat, targetFile: File) {
        val merged = mergeVisibleMeshes(scene)
        targetFile.parentFile?.mkdirs()
        when (format) {
            MeshFileFormat.OBJ -> targetFile.writeText(exportObj(merged), Charsets.UTF_8)
            MeshFileFormat.STL -> targetFile.writeBytes(exportStlBinary(merged))
            MeshFileFormat.PLY -> targetFile.writeText(exportPlyAscii(merged), Charsets.UTF_8)
            MeshFileFormat.GLTF -> targetFile.writeText(exportGltfJson(merged, scene.activeObject()?.material?.baseColor ?: Vec3(0.76f, 0.79f, 0.85f)), Charsets.UTF_8)
            MeshFileFormat.GLB -> targetFile.writeBytes(exportGlb(merged, scene.activeObject()?.material?.baseColor ?: Vec3(0.76f, 0.79f, 0.85f)))
            MeshFileFormat.FBX -> targetFile.writeText(ExtraMeshFormats.exportFbxAscii(merged), Charsets.UTF_8)
            MeshFileFormat.DAE -> targetFile.writeText(ExtraMeshFormats.exportDae(merged), Charsets.UTF_8)
        }
    }

    fun importFile(bytes: ByteArray, fileName: String): EditableMesh {
        val lower = fileName.lowercase(Locale.US)
        return when {
            lower.endsWith(".obj") -> importObj(String(bytes, Charsets.UTF_8))
            lower.endsWith(".stl") -> importStl(bytes)
            lower.endsWith(".ply") -> importPly(String(bytes, Charsets.UTF_8))
            lower.endsWith(".gltf") -> importGltfJson(String(bytes, Charsets.UTF_8))
            lower.endsWith(".glb") -> importGlb(bytes)
            lower.endsWith(".fbx") -> ExtraMeshFormats.importFbx(bytes)
            lower.endsWith(".dae") -> ExtraMeshFormats.importDae(bytes)
            else -> throw IllegalArgumentException("Unsupported format: $fileName")
        }
    }

    fun importFile(file: File): EditableMesh = importFile(file.readBytes(), file.name)

    fun mergeVisibleMeshes(scene: Scene): EditableMesh {
        val out = EditableMesh()
        for (obj in scene.objects) {
            if (!obj.visible || obj.type != SceneObjectType.MESH) continue
            val eval = obj.getEvaluatedMesh()
            eval.ensureUvs()
            val worldMat = scene.worldMatrix(obj)
            val baseIdx = out.vertices.size
            for (i in eval.vertices.indices) {
                out.vertices.add(Math3D.transformPoint(worldMat, eval.vertices[i]))
                out.uvs.add(eval.uvs[i].copyVec())
            }
            for (face in eval.faces) {
                out.faces.add(face.map { it + baseIdx }.toMutableList())
            }
        }
        return out
    }

    fun exportObj(mesh: EditableMesh): String {
        mesh.ensureUvs()
        val sb = StringBuilder()
        sb.append("# BlendX3D Studio V1 OBJ Export\n")
        sb.append("o BlendX3D_Scene\n")
        for (v in mesh.vertices) {
            sb.append(String.format(Locale.US, "v %.6f %.6f %.6f\n", v.x, v.y, v.z))
        }
        for (uv in mesh.uvs) {
            sb.append(String.format(Locale.US, "vt %.6f %.6f\n", uv.x, uv.y))
        }
        for (face in mesh.faces) {
            if (face.size < 3) continue
            sb.append("f")
            for (vi in face) {
                val idx = vi + 1
                sb.append(" ").append(idx).append("/").append(idx)
            }
            sb.append("\n")
        }
        return sb.toString()
    }

    fun importObj(text: String): EditableMesh {
        val verts = mutableListOf<Vec3>()
        val uvs = mutableListOf<Vec2>()
        val faces = mutableListOf<MutableList<Int>>()
        for (rawLine in text.lineSequence()) {
            val line = rawLine.trim()
            if (line.isEmpty() || line.startsWith("#")) continue
            val parts = line.split(Regex("\\s+"))
            when (parts[0]) {
                "v" -> if (parts.size >= 4) {
                    val x = parts[1].toFloatOrNull() ?: 0f
                    val y = parts[2].toFloatOrNull() ?: 0f
                    val z = parts[3].toFloatOrNull() ?: 0f
                    verts.add(Vec3(x, y, z))
                }
                "vt" -> if (parts.size >= 3) {
                    val u = parts[1].toFloatOrNull() ?: 0f
                    val v = parts[2].toFloatOrNull() ?: 0f
                    uvs.add(Vec2(u, v))
                }
                "f" -> if (parts.size >= 4) {
                    val f = mutableListOf<Int>()
                    for (i in 1 until parts.size) {
                        val token = parts[i].substringBefore("/")
                        val rawIdx = token.toIntOrNull() ?: continue
                        val resolved = if (rawIdx < 0) verts.size + rawIdx else rawIdx - 1
                        if (resolved in verts.indices) f.add(resolved)
                    }
                    if (f.size >= 3) faces.add(f)
                }
            }
        }
        val mesh = EditableMesh(verts, faces, uvs)
        mesh.ensureUvs()
        return mesh
    }

    fun exportStlBinary(mesh: EditableMesh): ByteArray {
        val tris = mesh.triangulateIndices()
        val buf = ByteBuffer.allocate(84 + tris.size * 50).order(ByteOrder.LITTLE_ENDIAN)
        val header = "BlendX3D Studio V1 Binary STL".toByteArray(Charsets.US_ASCII)
        buf.put(header, 0, header.size.coerceAtMost(80))
        buf.position(80)
        buf.putInt(tris.size)
        for ((i0, i1, i2) in tris) {
            val v0 = mesh.vertices[i0]
            val v1 = mesh.vertices[i1]
            val v2 = mesh.vertices[i2]
            val n = (v1 - v0).cross(v2 - v0).normalized()
            buf.putFloat(n.x); buf.putFloat(n.y); buf.putFloat(n.z)
            buf.putFloat(v0.x); buf.putFloat(v0.y); buf.putFloat(v0.z)
            buf.putFloat(v1.x); buf.putFloat(v1.y); buf.putFloat(v1.z)
            buf.putFloat(v2.x); buf.putFloat(v2.y); buf.putFloat(v2.z)
            buf.putShort(0)
        }
        return buf.array()
    }

    fun importStl(bytes: ByteArray): EditableMesh {
        if (bytes.size >= 84) {
            val bb = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
            bb.position(80)
            val triCount = bb.int
            val expectedSize = 84L + triCount.toLong() * 50L
            if (triCount > 0 && expectedSize == bytes.size.toLong()) {
                return importStlBinary(bytes, triCount)
            }
        }
        return importStlAscii(String(bytes, Charsets.UTF_8))
    }

    private fun importStlBinary(bytes: ByteArray, triCount: Int): EditableMesh {
        val bb = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
        bb.position(84)
        val verts = mutableListOf<Vec3>()
        val faces = mutableListOf<MutableList<Int>>()
        val vertMap = HashMap<String, Int>()
        fun addVertex(x: Float, y: Float, z: Float): Int {
            val key = "${(x * 10000f).toInt()}_${(y * 10000f).toInt()}_${(z * 10000f).toInt()}"
            return vertMap.getOrPut(key) {
                val idx = verts.size
                verts.add(Vec3(x, y, z))
                idx
            }
        }
        for (i in 0 until triCount) {
            bb.float; bb.float; bb.float
            val i0 = addVertex(bb.float, bb.float, bb.float)
            val i1 = addVertex(bb.float, bb.float, bb.float)
            val i2 = addVertex(bb.float, bb.float, bb.float)
            bb.short
            faces.add(mutableListOf(i0, i1, i2))
        }
        val mesh = EditableMesh(verts, faces)
        mesh.ensureUvs()
        return mesh
    }

    private fun importStlAscii(text: String): EditableMesh {
        val verts = mutableListOf<Vec3>()
        val faces = mutableListOf<MutableList<Int>>()
        val current = mutableListOf<Int>()
        for (rawLine in text.lineSequence()) {
            val line = rawLine.trim()
            if (line.startsWith("vertex ")) {
                val parts = line.split(Regex("\\s+"))
                if (parts.size >= 4) {
                    val v = Vec3(
                        parts[1].toFloatOrNull() ?: 0f,
                        parts[2].toFloatOrNull() ?: 0f,
                        parts[3].toFloatOrNull() ?: 0f
                    )
                    current.add(verts.size)
                    verts.add(v)
                    if (current.size == 3) {
                        faces.add(current.toMutableList())
                        current.clear()
                    }
                }
            }
        }
        val mesh = EditableMesh(verts, faces)
        mesh.ensureUvs()
        return mesh
    }

    fun exportPlyAscii(mesh: EditableMesh): String {
        val sb = StringBuilder()
        sb.append("ply\n")
        sb.append("format ascii 1.0\n")
        sb.append("comment BlendX3D Studio V1 PLY Export\n")
        sb.append("element vertex ${mesh.vertices.size}\n")
        sb.append("property float x\nproperty float y\nproperty float z\n")
        sb.append("element face ${mesh.faces.size}\n")
        sb.append("property list uchar int vertex_indices\n")
        sb.append("end_header\n")
        for (v in mesh.vertices) {
            sb.append(String.format(Locale.US, "%.6f %.6f %.6f\n", v.x, v.y, v.z))
        }
        for (f in mesh.faces) {
            sb.append(f.size)
            for (vi in f) sb.append(" ").append(vi)
            sb.append("\n")
        }
        return sb.toString()
    }

    fun importPly(text: String): EditableMesh {
        val lines = text.lines()
        var vertCount = 0
        var faceCount = 0
        var headerEnd = 0
        for (i in lines.indices) {
            val l = lines[i].trim()
            if (l.startsWith("element vertex ")) {
                vertCount = l.substringAfter("element vertex ").trim().toIntOrNull() ?: 0
            } else if (l.startsWith("element face ")) {
                faceCount = l.substringAfter("element face ").trim().toIntOrNull() ?: 0
            } else if (l == "end_header") {
                headerEnd = i + 1
                break
            }
        }
        val verts = mutableListOf<Vec3>()
        val faces = mutableListOf<MutableList<Int>>()
        var cursor = headerEnd
        for (i in 0 until vertCount) {
            if (cursor >= lines.size) break
            val parts = lines[cursor++].trim().split(Regex("\\s+"))
            if (parts.size >= 3) {
                verts.add(Vec3(parts[0].toFloatOrNull() ?: 0f, parts[1].toFloatOrNull() ?: 0f, parts[2].toFloatOrNull() ?: 0f))
            }
        }
        for (i in 0 until faceCount) {
            if (cursor >= lines.size) break
            val parts = lines[cursor++].trim().split(Regex("\\s+"))
            if (parts.size >= 4) {
                val n = parts[0].toIntOrNull() ?: 0
                val f = mutableListOf<Int>()
                for (k in 1..n) {
                    if (k < parts.size) {
                        val idx = parts[k].toIntOrNull()
                        if (idx != null && idx in verts.indices) f.add(idx)
                    }
                }
                if (f.size >= 3) faces.add(f)
            }
        }
        val mesh = EditableMesh(verts, faces)
        mesh.ensureUvs()
        return mesh
    }

    private fun buildGltfPayload(mesh: EditableMesh, baseColor: Vec3, embedDataUri: Boolean): Pair<JSONObject, ByteArray> {
        val tris = mesh.triangulateIndices()
        val normals = mesh.computeVertexNormals()
        val posBytes = mesh.vertices.size * 12
        val normBytes = mesh.vertices.size * 12
        val idxBytes = tris.size * 3 * 4
        val totalBin = posBytes + normBytes + idxBytes
        val paddedBin = (totalBin + 3) and 3.inv()
        val bin = ByteBuffer.allocate(paddedBin).order(ByteOrder.LITTLE_ENDIAN)

        var minX = Float.POSITIVE_INFINITY; var minY = Float.POSITIVE_INFINITY; var minZ = Float.POSITIVE_INFINITY
        var maxX = Float.NEGATIVE_INFINITY; var maxY = Float.NEGATIVE_INFINITY; var maxZ = Float.NEGATIVE_INFINITY
        for (v in mesh.vertices) {
            bin.putFloat(v.x); bin.putFloat(v.y); bin.putFloat(v.z)
            if (v.x < minX) minX = v.x; if (v.y < minY) minY = v.y; if (v.z < minZ) minZ = v.z
            if (v.x > maxX) maxX = v.x; if (v.y > maxY) maxY = v.y; if (v.z > maxZ) maxZ = v.z
        }
        for (n in normals) {
            bin.putFloat(n.x); bin.putFloat(n.y); bin.putFloat(n.z)
        }
        for ((a, b, c) in tris) {
            bin.putInt(a); bin.putInt(b); bin.putInt(c)
        }
        val binBytes = bin.array()

        val root = JSONObject()
        root.put("asset", JSONObject().put("version", "2.0").put("generator", "BlendX3D Studio V1"))
        root.put("scene", 0)
        root.put("scenes", JSONArray().put(JSONObject().put("nodes", JSONArray().put(0))))
        root.put("nodes", JSONArray().put(JSONObject().put("mesh", 0).put("name", "BlendX3D_Scene")))

        val bufferObj = JSONObject().put("byteLength", binBytes.size)
        if (embedDataUri) {
            val b64 = Base64.encodeToString(binBytes, Base64.NO_WRAP)
            bufferObj.put("uri", "data:application/octet-stream;base64,$b64")
        }
        root.put("buffers", JSONArray().put(bufferObj))

        val views = JSONArray()
        views.put(JSONObject().put("buffer", 0).put("byteOffset", 0).put("byteLength", posBytes).put("target", 34962))
        views.put(JSONObject().put("buffer", 0).put("byteOffset", posBytes).put("byteLength", normBytes).put("target", 34962))
        views.put(JSONObject().put("buffer", 0).put("byteOffset", posBytes + normBytes).put("byteLength", idxBytes).put("target", 34963))
        root.put("bufferViews", views)

        val accessors = JSONArray()
        val posAcc = JSONObject()
            .put("bufferView", 0)
            .put("componentType", 5126)
            .put("count", mesh.vertices.size)
            .put("type", "VEC3")
        if (mesh.vertices.isNotEmpty()) {
            posAcc.put("min", JSONArray().put(minX.toDouble()).put(minY.toDouble()).put(minZ.toDouble()))
            posAcc.put("max", JSONArray().put(maxX.toDouble()).put(maxY.toDouble()).put(maxZ.toDouble()))
        }
        accessors.put(posAcc)
        accessors.put(JSONObject().put("bufferView", 1).put("componentType", 5126).put("count", mesh.vertices.size).put("type", "VEC3"))
        accessors.put(JSONObject().put("bufferView", 2).put("componentType", 5125).put("count", tris.size * 3).put("type", "SCALAR"))
        root.put("accessors", accessors)

        val pbr = JSONObject()
            .put("baseColorFactor", JSONArray().put(baseColor.x.toDouble()).put(baseColor.y.toDouble()).put(baseColor.z.toDouble()).put(1.0))
            .put("metallicFactor", 0.1)
            .put("roughnessFactor", 0.5)
        root.put("materials", JSONArray().put(JSONObject().put("name", "BlendX3DMat").put("pbrMetallicRoughness", pbr)))

        val prim = JSONObject()
            .put("attributes", JSONObject().put("POSITION", 0).put("NORMAL", 1))
            .put("indices", 2)
            .put("material", 0)
        root.put("meshes", JSONArray().put(JSONObject().put("primitives", JSONArray().put(prim))))
        return Pair(root, binBytes)
    }

    fun exportGltfJson(mesh: EditableMesh, baseColor: Vec3): String {
        val (json, _) = buildGltfPayload(mesh, baseColor, embedDataUri = true)
        return json.toString(2)
    }

    fun exportGlb(mesh: EditableMesh, baseColor: Vec3): ByteArray {
        val (json, binBytes) = buildGltfPayload(mesh, baseColor, embedDataUri = false)
        val rawJson = json.toString().toByteArray(Charsets.UTF_8)
        val jsonPad = (4 - (rawJson.size % 4)) % 4
        val jsonChunkLen = rawJson.size + jsonPad
        val binPad = (4 - (binBytes.size % 4)) % 4
        val binChunkLen = binBytes.size + binPad
        val totalLen = 12 + 8 + jsonChunkLen + 8 + binChunkLen

        val out = ByteArrayOutputStream(totalLen)
        val hdr = ByteBuffer.allocate(12).order(ByteOrder.LITTLE_ENDIAN)
        hdr.putInt(0x46546C67)
        hdr.putInt(2)
        hdr.putInt(totalLen)
        out.write(hdr.array())

        val jHdr = ByteBuffer.allocate(8).order(ByteOrder.LITTLE_ENDIAN)
        jHdr.putInt(jsonChunkLen)
        jHdr.putInt(0x4E4F534A)
        out.write(jHdr.array())
        out.write(rawJson)
        repeat(jsonPad) { out.write(0x20) }

        val bHdr = ByteBuffer.allocate(8).order(ByteOrder.LITTLE_ENDIAN)
        bHdr.putInt(binChunkLen)
        bHdr.putInt(0x004E4942)
        out.write(bHdr.array())
        out.write(binBytes)
        repeat(binPad) { out.write(0) }
        return out.toByteArray()
    }

    fun importGlb(bytes: ByteArray): EditableMesh {
        if (bytes.size < 20) throw IllegalArgumentException("Invalid GLB file")
        val bb = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
        val magic = bb.int
        if (magic != 0x46546C67) throw IllegalArgumentException("Not a valid GLB header")
        bb.int
        bb.int
        var jsonStr = ""
        var binData = ByteArray(0)
        while (bb.remaining() >= 8) {
            val chunkLen = bb.int
            val chunkType = bb.int
            if (chunkLen < 0 || chunkLen > bb.remaining()) break
            val chunk = ByteArray(chunkLen)
            bb.get(chunk)
            if (chunkType == 0x4E4F534A) {
                jsonStr = String(chunk, Charsets.UTF_8).trim()
            } else if (chunkType == 0x004E4942) {
                binData = chunk
            }
        }
        return parseGltfCore(JSONObject(jsonStr), binData)
    }

    fun importGltfJson(text: String): EditableMesh {
        val root = JSONObject(text)
        var binData = ByteArray(0)
        val buffers = root.optJSONArray("buffers")
        if (buffers != null && buffers.length() > 0) {
            val uri = buffers.getJSONObject(0).optString("uri", "")
            val idx = uri.indexOf("base64,")
            if (idx >= 0) {
                binData = Base64.decode(uri.substring(idx + 7), Base64.DEFAULT)
            }
        }
        return parseGltfCore(root, binData)
    }

    private fun parseGltfCore(root: JSONObject, binData: ByteArray): EditableMesh {
        val meshes = root.optJSONArray("meshes") ?: throw IllegalArgumentException("No meshes in glTF")
        val accessors = root.getJSONArray("accessors")
        val bufferViews = root.getJSONArray("bufferViews")
        val bb = ByteBuffer.wrap(binData).order(ByteOrder.LITTLE_ENDIAN)

        val verts = mutableListOf<Vec3>()
        val faces = mutableListOf<MutableList<Int>>()

        for (mi in 0 until meshes.length()) {
            val prims = meshes.getJSONObject(mi).optJSONArray("primitives") ?: continue
            for (pi in 0 until prims.length()) {
                val prim = prims.getJSONObject(pi)
                val attrs = prim.getJSONObject("attributes")
                if (!attrs.has("POSITION")) continue
                val posAccIdx = attrs.getInt("POSITION")
                val posAcc = accessors.getJSONObject(posAccIdx)
                val posView = bufferViews.getJSONObject(posAcc.getInt("bufferView"))
                val posOffset = posView.optInt("byteOffset", 0) + posAcc.optInt("byteOffset", 0)
                val posStride = posView.optInt("byteStride", 12).let { if (it <= 0) 12 else it }
                val posCount = posAcc.getInt("count")
                val baseVertOffset = verts.size

                for (i in 0 until posCount) {
                    val off = posOffset + i * posStride
                    if (off + 12 <= binData.size) {
                        verts.add(Vec3(bb.getFloat(off), bb.getFloat(off + 4), bb.getFloat(off + 8)))
                    }
                }

                if (prim.has("indices")) {
                    val idxAcc = accessors.getJSONObject(prim.getInt("indices"))
                    val idxView = bufferViews.getJSONObject(idxAcc.getInt("bufferView"))
                    val idxOffset = idxView.optInt("byteOffset", 0) + idxAcc.optInt("byteOffset", 0)
                    val compType = idxAcc.getInt("componentType")
                    val idxCount = idxAcc.getInt("count")
                    val indices = IntArray(idxCount)
                    for (i in 0 until idxCount) {
                        indices[i] = when (compType) {
                            5121 -> binData[idxOffset + i].toInt() and 0xFF
                            5123 -> bb.getShort(idxOffset + i * 2).toInt() and 0xFFFF
                            5125 -> bb.getInt(idxOffset + i * 4)
                            else -> 0
                        } + baseVertOffset
                    }
                    var k = 0
                    while (k + 2 < indices.size) {
                        faces.add(mutableListOf(indices[k], indices[k + 1], indices[k + 2]))
                        k += 3
                    }
                } else {
                    var k = 0
                    while (k + 2 < posCount) {
                        faces.add(mutableListOf(baseVertOffset + k, baseVertOffset + k + 1, baseVertOffset + k + 2))
                        k += 3
                    }
                }
            }
        }
        val mesh = EditableMesh(verts, faces)
        mesh.ensureUvs()
        return mesh
    }
}
