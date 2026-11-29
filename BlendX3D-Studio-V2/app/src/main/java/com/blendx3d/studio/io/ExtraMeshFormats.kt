package com.blendx3d.studio.io

import com.blendx3d.studio.engine.Vec2
import com.blendx3d.studio.engine.Vec3
import com.blendx3d.studio.mesh.EditableMesh
import org.w3c.dom.Element
import java.io.ByteArrayInputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.Locale
import java.util.zip.Inflater
import javax.xml.parsers.DocumentBuilderFactory

/** FBX (ASCII export, ASCII + binary import) and COLLADA DAE (export + import). */
object ExtraMeshFormats {

    // ------------------------------------------------------------------ FBX export
    fun exportFbxAscii(mesh: EditableMesh): String {
        mesh.ensureUvs()
        val sb = StringBuilder()
        sb.append("; FBX 7.4.0 project file\n")
        sb.append("FBXHeaderExtension:  {\n\tFBXHeaderVersion: 1003\n\tFBXVersion: 7400\n}\n")
        sb.append("GlobalSettings:  {\n\tVersion: 1000\n\tProperties70:  {\n")
        sb.append("\t\tP: \"UpAxis\", \"int\", \"Integer\", \"\",1\n")
        sb.append("\t\tP: \"UpAxisSign\", \"int\", \"Integer\", \"\",1\n")
        sb.append("\t\tP: \"FrontAxis\", \"int\", \"Integer\", \"\",2\n")
        sb.append("\t\tP: \"FrontAxisSign\", \"int\", \"Integer\", \"\",1\n")
        sb.append("\t\tP: \"CoordAxis\", \"int\", \"Integer\", \"\",0\n")
        sb.append("\t\tP: \"CoordAxisSign\", \"int\", \"Integer\", \"\",1\n")
        sb.append("\t\tP: \"UnitScaleFactor\", \"double\", \"Number\", \"\",1\n")
        sb.append("\t}\n}\n")
        sb.append("Definitions:  {\n\tVersion: 100\n\tCount: 2\n")
        sb.append("\tObjectType: \"Geometry\" {\n\t\tCount: 1\n\t}\n")
        sb.append("\tObjectType: \"Model\" {\n\t\tCount: 1\n\t}\n}\n")

        val polyIdx = ArrayList<Int>()
        val uvIdx = ArrayList<Int>()
        for (face in mesh.faces) {
            if (face.size < 3) continue
            for (k in face.indices) {
                val vi = face[k]
                polyIdx.add(if (k == face.size - 1) -vi - 1 else vi)
                uvIdx.add(vi)
            }
        }

        sb.append("Objects:  {\n")
        sb.append("\tGeometry: 1000001, \"Geometry::BlendX3D\", \"Mesh\" {\n")
        sb.append("\t\tVertices: *").append(mesh.vertices.size * 3).append(" {\n\t\t\ta: ")
        for (i in mesh.vertices.indices) {
            val v = mesh.vertices[i]
            if (i > 0) sb.append(',')
            sb.append(String.format(Locale.US, "%.6f,%.6f,%.6f", v.x, v.y, v.z))
        }
        sb.append("\n\t\t}\n")
        sb.append("\t\tPolygonVertexIndex: *").append(polyIdx.size).append(" {\n\t\t\ta: ")
        sb.append(polyIdx.joinToString(","))
        sb.append("\n\t\t}\n")
        sb.append("\t\tGeometryVersion: 124\n")
        sb.append("\t\tLayerElementUV: 0 {\n\t\t\tVersion: 101\n\t\t\tName: \"UVMap\"\n")
        sb.append("\t\t\tMappingInformationType: \"ByPolygonVertex\"\n\t\t\tReferenceInformationType: \"IndexToDirect\"\n")
        sb.append("\t\t\tUV: *").append(mesh.uvs.size * 2).append(" {\n\t\t\t\ta: ")
        for (i in mesh.uvs.indices) {
            if (i > 0) sb.append(',')
            sb.append(String.format(Locale.US, "%.6f,%.6f", mesh.uvs[i].x, mesh.uvs[i].y))
        }
        sb.append("\n\t\t\t}\n")
        sb.append("\t\t\tUVIndex: *").append(uvIdx.size).append(" {\n\t\t\t\ta: ")
        sb.append(uvIdx.joinToString(","))
        sb.append("\n\t\t\t}\n\t\t}\n")
        sb.append("\t\tLayer: 0 {\n\t\t\tVersion: 100\n\t\t\tLayerElement:  {\n\t\t\t\tType: \"LayerElementUV\"\n\t\t\t\tTypedIndex: 0\n\t\t\t}\n\t\t}\n")
        sb.append("\t}\n")
        sb.append("\tModel: 2000001, \"Model::BlendX3D_Scene\", \"Mesh\" {\n\t\tVersion: 232\n\t\tProperties70:  {\n")
        sb.append("\t\t\tP: \"Lcl Translation\", \"Lcl Translation\", \"\", \"A\",0,0,0\n")
        sb.append("\t\t}\n\t}\n}\n")
        sb.append("Connections:  {\n\tC: \"OO\",2000001,0\n\tC: \"OO\",1000001,2000001\n}\n")
        return sb.toString()
    }

    // ------------------------------------------------------------------ FBX import
    fun importFbx(bytes: ByteArray): EditableMesh {
        val magic = "Kaydara FBX Binary"
        val isBinary = bytes.size > 27 && String(bytes, 0, magic.length, Charsets.ISO_8859_1) == magic
        val mesh = if (isBinary) importFbxBinary(bytes) else importFbxAscii(String(bytes, Charsets.UTF_8))
        if (mesh.vertices.isEmpty() || mesh.faces.isEmpty()) throw IllegalArgumentException("FBX contains no polygon geometry")
        return mesh
    }

    private fun appendFbxGeometry(mesh: EditableMesh, verts: DoubleArray, poly: IntArray) {
        val base = mesh.vertices.size
        var i = 0
        while (i + 2 < verts.size) {
            mesh.vertices.add(Vec3(verts[i].toFloat(), verts[i + 1].toFloat(), verts[i + 2].toFloat()))
            i += 3
        }
        val count = verts.size / 3
        var current = mutableListOf<Int>()
        for (raw in poly) {
            val end = raw < 0
            val idx = if (end) -raw - 1 else raw
            if (idx in 0 until count) current.add(idx + base)
            if (end) {
                if (current.size >= 3) mesh.faces.add(current)
                current = mutableListOf()
            }
        }
    }

    private fun readAsciiNumbers(text: String, key: String, from: Int): Pair<String, Int>? {
        val k = text.indexOf(key, from)
        if (k < 0) return null
        val a = text.indexOf("a:", k)
        if (a < 0) return null
        val close = text.indexOf('}', a)
        if (close < 0) return null
        return Pair(text.substring(a + 2, close), close)
    }

    private fun importFbxAscii(text: String): EditableMesh {
        val mesh = EditableMesh()
        var cursor = 0
        while (true) {
            val v = readAsciiNumbers(text, "Vertices: *", cursor) ?: break
            val p = readAsciiNumbers(text, "PolygonVertexIndex: *", v.second) ?: break
            val verts = v.first.split(',', ' ', '\n', '\r', '\t').filter { it.isNotBlank() }.map { it.trim().toDouble() }.toDoubleArray()
            val poly = p.first.split(',', ' ', '\n', '\r', '\t').filter { it.isNotBlank() }.map { it.trim().toInt() }.toIntArray()
            appendFbxGeometry(mesh, verts, poly)
            cursor = p.second
        }
        return mesh
    }

    private class FbxNode(val name: String) {
        val props = ArrayList<Any>()
        val children = ArrayList<FbxNode>()
    }

    private class FbxReader(val data: ByteArray) {
        val bb: ByteBuffer = ByteBuffer.wrap(data).order(ByteOrder.LITTLE_ENDIAN)
        var version = 0
        fun readAll(): List<FbxNode> {
            bb.position(23)
            version = bb.int
            val out = ArrayList<FbxNode>()
            while (bb.position() + 13 <= data.size) {
                val n = readNode() ?: break
                out.add(n)
            }
            return out
        }

        private fun readNode(): FbxNode? {
            val wide = version >= 7500
            val endOffset: Long
            val numProps: Long
            if (wide) {
                endOffset = bb.long; numProps = bb.long; bb.long
            } else {
                endOffset = bb.int.toLong() and 0xFFFFFFFFL
                numProps = bb.int.toLong() and 0xFFFFFFFFL
                bb.int
            }
            val nameLen = bb.get().toInt() and 0xFF
            if (endOffset == 0L) return null
            val nameBytes = ByteArray(nameLen)
            bb.get(nameBytes)
            val node = FbxNode(String(nameBytes, Charsets.ISO_8859_1))
            for (i in 0 until numProps.toInt()) node.props.add(readProperty())
            while (bb.position() < endOffset) {
                val child = readNode() ?: break
                node.children.add(child)
            }
            bb.position(endOffset.toInt())
            return node
        }

        private fun readProperty(): Any {
            val type = bb.get().toInt().toChar()
            return when (type) {
                'Y' -> bb.short.toLong()
                'C' -> bb.get().toLong()
                'I' -> bb.int.toLong()
                'L' -> bb.long
                'F' -> bb.float.toDouble()
                'D' -> bb.double
                'S', 'R' -> {
                    val len = bb.int
                    val arr = ByteArray(len)
                    bb.get(arr)
                    if (type == 'S') String(arr, Charsets.ISO_8859_1) else arr
                }
                'f', 'd', 'l', 'i', 'b' -> readArray(type)
                else -> throw IllegalArgumentException("Unsupported FBX property type: $type")
            }
        }

        private fun readArray(type: Char): Any {
            val length = bb.int
            val encoding = bb.int
            val compLen = bb.int
            val elemSize = when (type) { 'd', 'l' -> 8; 'f', 'i' -> 4; else -> 1 }
            val raw: ByteArray = if (encoding == 1) {
                val comp = ByteArray(compLen)
                bb.get(comp)
                val inf = Inflater()
                inf.setInput(comp)
                val out = ByteArray(length * elemSize)
                var off = 0
                while (off < out.size && !inf.finished()) {
                    val n = inf.inflate(out, off, out.size - off)
                    if (n == 0 && (inf.needsInput() || inf.needsDictionary())) break
                    off += n
                }
                inf.end()
                out
            } else {
                val r = ByteArray(length * elemSize)
                bb.get(r)
                r
            }
            val buf = ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN)
            return when (type) {
                'd' -> DoubleArray(length) { buf.double }
                'f' -> DoubleArray(length) { buf.float.toDouble() }
                'l' -> DoubleArray(length) { buf.long.toDouble() }
                'i' -> IntArray(length) { buf.int }
                else -> raw
            }
        }
    }

    private fun importFbxBinary(bytes: ByteArray): EditableMesh {
        val roots = FbxReader(bytes).readAll()
        val mesh = EditableMesh()
        fun walk(n: FbxNode) {
            if (n.name == "Geometry") {
                val v = n.children.firstOrNull { it.name == "Vertices" }?.props?.firstOrNull() as? DoubleArray
                val p = n.children.firstOrNull { it.name == "PolygonVertexIndex" }?.props?.firstOrNull() as? IntArray
                if (v != null && p != null) appendFbxGeometry(mesh, v, p)
            }
            for (c in n.children) walk(c)
        }
        for (r in roots) walk(r)
        return mesh
    }

    // ------------------------------------------------------------------ DAE export
    fun exportDae(mesh: EditableMesh): String {
        mesh.ensureUvs()
        val faces = mesh.faces.filter { it.size >= 3 }
        val sb = StringBuilder()
        sb.append("<?xml version=\"1.0\" encoding=\"utf-8\"?>\n")
        sb.append("<COLLADA xmlns=\"http://www.collada.org/2005/11/COLLADASchema\" version=\"1.4.1\">\n")
        sb.append("  <asset><contributor><authoring_tool>BlendX3D Studio</authoring_tool></contributor><unit name=\"meter\" meter=\"1\"/><up_axis>Y_UP</up_axis></asset>\n")
        sb.append("  <library_geometries>\n    <geometry id=\"mesh-geom\" name=\"BlendX3D_Scene\">\n      <mesh>\n")
        sb.append("        <source id=\"mesh-positions\">\n          <float_array id=\"mesh-positions-array\" count=\"").append(mesh.vertices.size * 3).append("\">")
        for (i in mesh.vertices.indices) {
            val v = mesh.vertices[i]
            if (i > 0) sb.append(' ')
            sb.append(String.format(Locale.US, "%.6f %.6f %.6f", v.x, v.y, v.z))
        }
        sb.append("</float_array>\n          <technique_common><accessor source=\"#mesh-positions-array\" count=\"").append(mesh.vertices.size)
        sb.append("\" stride=\"3\"><param name=\"X\" type=\"float\"/><param name=\"Y\" type=\"float\"/><param name=\"Z\" type=\"float\"/></accessor></technique_common>\n        </source>\n")
        sb.append("        <source id=\"mesh-uvs\">\n          <float_array id=\"mesh-uvs-array\" count=\"").append(mesh.uvs.size * 2).append("\">")
        for (i in mesh.uvs.indices) {
            if (i > 0) sb.append(' ')
            sb.append(String.format(Locale.US, "%.6f %.6f", mesh.uvs[i].x, mesh.uvs[i].y))
        }
        sb.append("</float_array>\n          <technique_common><accessor source=\"#mesh-uvs-array\" count=\"").append(mesh.uvs.size)
        sb.append("\" stride=\"2\"><param name=\"S\" type=\"float\"/><param name=\"T\" type=\"float\"/></accessor></technique_common>\n        </source>\n")
        sb.append("        <vertices id=\"mesh-vertices\"><input semantic=\"POSITION\" source=\"#mesh-positions\"/></vertices>\n")
        sb.append("        <polylist count=\"").append(faces.size).append("\">\n")
        sb.append("          <input semantic=\"VERTEX\" source=\"#mesh-vertices\" offset=\"0\"/>\n")
        sb.append("          <input semantic=\"TEXCOORD\" source=\"#mesh-uvs\" offset=\"1\" set=\"0\"/>\n")
        sb.append("          <vcount>").append(faces.joinToString(" ") { it.size.toString() }).append("</vcount>\n")
        sb.append("          <p>")
        var first = true
        for (f in faces) {
            for (vi in f) {
                if (!first) sb.append(' ')
                first = false
                sb.append(vi).append(' ').append(vi)
            }
        }
        sb.append("</p>\n        </polylist>\n      </mesh>\n    </geometry>\n  </library_geometries>\n")
        sb.append("  <library_visual_scenes>\n    <visual_scene id=\"Scene\" name=\"Scene\">\n")
        sb.append("      <node id=\"BlendX3D_Scene\" name=\"BlendX3D_Scene\" type=\"NODE\"><instance_geometry url=\"#mesh-geom\"/></node>\n")
        sb.append("    </visual_scene>\n  </library_visual_scenes>\n")
        sb.append("  <scene><instance_visual_scene url=\"#Scene\"/></scene>\n</COLLADA>\n")
        return sb.toString()
    }

    // ------------------------------------------------------------------ DAE import
    private fun floats(text: String): FloatArray {
        val parts = text.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
        return FloatArray(parts.size) { parts[it].toFloatOrNull() ?: 0f }
    }

    private fun ints(text: String): IntArray {
        val parts = text.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
        return IntArray(parts.size) { parts[it].toIntOrNull() ?: 0 }
    }

    private fun childElements(parent: Element, tag: String): List<Element> {
        val out = ArrayList<Element>()
        val nodes = parent.childNodes
        for (i in 0 until nodes.length) {
            val n = nodes.item(i)
            if (n is Element && n.tagName.substringAfter(':') == tag) out.add(n)
        }
        return out
    }

    fun importDae(bytes: ByteArray): EditableMesh {
        val factory = DocumentBuilderFactory.newInstance()
        val doc = factory.newDocumentBuilder().parse(ByteArrayInputStream(bytes))
        val zUp = doc.getElementsByTagName("up_axis").let { l ->
            l.length > 0 && l.item(0).textContent.trim().equals("Z_UP", ignoreCase = true)
        }
        val out = EditableMesh()
        val meshNodes = doc.getElementsByTagName("mesh")
        for (mi in 0 until meshNodes.length) {
            val meshEl = meshNodes.item(mi) as? Element ?: continue

            val sources = HashMap<String, Pair<FloatArray, Int>>()
            for (src in childElements(meshEl, "source")) {
                val id = src.getAttribute("id")
                val arr = childElements(src, "float_array").firstOrNull() ?: continue
                var stride = 3
                val accessors = src.getElementsByTagName("accessor")
                if (accessors.length > 0) {
                    stride = (accessors.item(0) as Element).getAttribute("stride").toIntOrNull() ?: 3
                }
                sources[id] = Pair(floats(arr.textContent), stride)
            }
            var vertexSourceId: String? = null
            var vertexElemId = ""
            for (vEl in childElements(meshEl, "vertices")) {
                vertexElemId = vEl.getAttribute("id")
                for (inp in childElements(vEl, "input")) {
                    if (inp.getAttribute("semantic") == "POSITION") vertexSourceId = inp.getAttribute("source").removePrefix("#")
                }
            }
            val pos = sources[vertexSourceId ?: ""] ?: continue
            val posData = pos.first
            val posStride = pos.second.coerceAtLeast(3)
            val vCount = posData.size / posStride
            val base = out.vertices.size
            for (i in 0 until vCount) {
                val x = posData[i * posStride]
                val y = posData[i * posStride + 1]
                val z = posData[i * posStride + 2]
                out.vertices.add(if (zUp) Vec3(x, z, -y) else Vec3(x, y, z))
            }
            val uvForVertex = arrayOfNulls<Vec2>(vCount)

            val prims = ArrayList<Element>()
            prims.addAll(childElements(meshEl, "polylist"))
            prims.addAll(childElements(meshEl, "triangles"))
            prims.addAll(childElements(meshEl, "polygons"))
            for (prim in prims) {
                var vOffset = 0
                var tOffset = -1
                var tSource: Pair<FloatArray, Int>? = null
                var maxOffset = 0
                for (inp in childElements(prim, "input")) {
                    val off = inp.getAttribute("offset").toIntOrNull() ?: 0
                    if (off > maxOffset) maxOffset = off
                    val sem = inp.getAttribute("semantic")
                    if (sem == "VERTEX") vOffset = off
                    if (sem == "TEXCOORD" && tOffset < 0) {
                        tOffset = off
                        tSource = sources[inp.getAttribute("source").removePrefix("#")]
                    }
                }
                val stride = maxOffset + 1
                fun corner(p: IntArray, cornerIndex: Int): Int {
                    val vi = p.getOrElse(cornerIndex * stride + vOffset) { 0 }
                    val ts = tSource
                    if (tOffset >= 0 && ts != null && vi in 0 until vCount && uvForVertex[vi] == null) {
                        val ti = p.getOrElse(cornerIndex * stride + tOffset) { 0 }
                        val st = ts.second.coerceAtLeast(2)
                        if ((ti + 1) * st <= ts.first.size || ti * st + 1 < ts.first.size) {
                            uvForVertex[vi] = Vec2(ts.first[ti * st], ts.first[ti * st + 1])
                        }
                    }
                    return vi
                }
                val tag = prim.tagName.substringAfter(':')
                when (tag) {
                    "polylist" -> {
                        val vc = ints(childElements(prim, "vcount").firstOrNull()?.textContent ?: "")
                        val p = ints(childElements(prim, "p").firstOrNull()?.textContent ?: "")
                        var c = 0
                        for (n in vc) {
                            val face = mutableListOf<Int>()
                            for (k in 0 until n) {
                                val vi = corner(p, c + k)
                                if (vi in 0 until vCount) face.add(vi + base)
                            }
                            c += n
                            if (face.size >= 3) out.faces.add(face)
                        }
                    }
                    "triangles" -> {
                        val p = ints(childElements(prim, "p").firstOrNull()?.textContent ?: "")
                        val corners = p.size / stride
                        var c = 0
                        while (c + 2 < corners) {
                            val face = mutableListOf<Int>()
                            for (k in 0 until 3) {
                                val vi = corner(p, c + k)
                                if (vi in 0 until vCount) face.add(vi + base)
                            }
                            if (face.size == 3) out.faces.add(face)
                            c += 3
                        }
                    }
                    else -> {
                        for (pEl in childElements(prim, "p")) {
                            val p = ints(pEl.textContent)
                            val corners = p.size / stride
                            val face = mutableListOf<Int>()
                            for (k in 0 until corners) {
                                val vi = corner(p, k)
                                if (vi in 0 until vCount) face.add(vi + base)
                            }
                            if (face.size >= 3) out.faces.add(face)
                        }
                    }
                }
            }
            for (i in 0 until vCount) {
                val uv = uvForVertex[i]
                out.uvs.add(uv ?: Vec2(out.vertices[base + i].x * 0.5f + 0.5f, out.vertices[base + i].y * 0.5f + 0.5f))
            }
        }
        if (out.vertices.isEmpty() || out.faces.isEmpty()) throw IllegalArgumentException("DAE contains no mesh geometry")
        return out
    }
}
