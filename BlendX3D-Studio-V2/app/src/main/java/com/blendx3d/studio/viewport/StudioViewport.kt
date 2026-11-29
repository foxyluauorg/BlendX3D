package com.blendx3d.studio.viewport

import android.content.Context
import android.opengl.GLSurfaceView
import android.view.MotionEvent
import com.blendx3d.studio.engine.GizmoAxis
import com.blendx3d.studio.engine.GizmoMath
import com.blendx3d.studio.engine.HistoryManager
import com.blendx3d.studio.engine.Math3D
import com.blendx3d.studio.engine.Scene
import com.blendx3d.studio.engine.SceneObject
import com.blendx3d.studio.engine.SceneObjectType
import com.blendx3d.studio.engine.StudioTool
import com.blendx3d.studio.engine.Vec3
import com.blendx3d.studio.engine.WorkspaceMode
import com.blendx3d.studio.mesh.EditSelectionMode
import com.blendx3d.studio.mesh.EditableMesh
import com.blendx3d.studio.mesh.SculptEngine
import com.blendx3d.studio.physics.PhysicsEngine
import com.blendx3d.studio.render.StudioRenderer
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.sqrt

class StudioViewport(
    context: Context,
    private val scene: Scene,
    private val sceneLock: Any,
    private val history: HistoryManager,
    private val physicsEngine: PhysicsEngine,
    private val onSceneChanged: (String) -> Unit
) : GLSurfaceView(context) {

    val studioRenderer = StudioRenderer(scene, sceneLock, physicsEngine)

    private var downX = 0f
    private var downY = 0f
    private var lastX = 0f
    private var lastY = 0f
    private var lastPinchDist = 0f
    private var lastMidX = 0f
    private var lastMidY = 0f
    private var isDraggingGizmo = false
    private var isSculpting = false
    private var activeGizmoAxis = GizmoAxis.NONE
    private var gizmoOrigin = Vec3()
    private var dragAxes: Array<Vec3> = arrayOf(Vec3(1f, 0f, 0f), Vec3(0f, 1f, 0f), Vec3(0f, 0f, 1f))
    private var dragAxisDir = Vec3()
    private var dragAxisIndex = 0
    private var dragStartParam = 0f
    private var dragStartAngle = 0f
    private var dragPrevAngle = 0f
    private var dragAccAngle = 0f
    private var dragPlaneU = Vec3()
    private var dragPlaneW = Vec3()
    private var dragStartPos = Vec3()
    private var dragStartRot = Vec3()
    private var dragStartScale = Vec3(1f, 1f, 1f)
    private var dragStartVerts = HashMap<Int, Vec3>()
    private var dragWorld = Math3D.identityMat4()
    private var dragInvWorld = Math3D.identityMat4()
    private var dragEditMode = false
    private var dragStartScreenDist = 60f
    private var dragGizmoScale = 1f
    private var lastSculptHitLocal: Vec3? = null
    private var movedDistance = 0f

    init {
        setEGLContextClientVersion(2)
        setRenderer(studioRenderer)
        renderMode = RENDERMODE_CONTINUOUSLY
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                downX = event.x
                downY = event.y
                lastX = event.x
                lastY = event.y
                movedDistance = 0f
                isDraggingGizmo = false
                isSculpting = false
                activeGizmoAxis = GizmoAxis.NONE
                lastSculptHitLocal = null

                synchronized(sceneLock) {
                    if (scene.workspaceMode == WorkspaceMode.SCULPT) {
                        val hit = raycastActiveMeshLocal(event.x, event.y)
                        if (hit != null) {
                            history.record("Sculpt Stroke", scene)
                            isSculpting = true
                            lastSculptHitLocal = hit
                            val active = scene.activeObject()
                            if (active != null && active.type == SceneObjectType.MESH) {
                                SculptEngine.applyStroke(active.mesh, hit, Vec3(), scene.sculptSettings)
                                active.invalidateMesh()
                            }
                        }
                    } else if (scene.activeTool == StudioTool.MOVE || scene.activeTool == StudioTool.ROTATE || scene.activeTool == StudioTool.SCALE) {
                        beginGizmoDrag(event.x, event.y)
                    }
                }
            }

            MotionEvent.ACTION_POINTER_DOWN -> {
                isDraggingGizmo = false
                isSculpting = false
                studioRenderer.highlightedAxis = GizmoAxis.NONE
                if (event.pointerCount >= 2) {
                    lastPinchDist = pinchDistance(event)
                    lastMidX = (event.getX(0) + event.getX(1)) * 0.5f
                    lastMidY = (event.getY(0) + event.getY(1)) * 0.5f
                }
            }

            MotionEvent.ACTION_MOVE -> {
                if (event.pointerCount == 1) {
                    val dx = event.x - lastX
                    val dy = event.y - lastY
                    movedDistance += sqrt(dx * dx + dy * dy)

                    if (isDraggingGizmo && activeGizmoAxis != GizmoAxis.NONE) {
                        handleGizmoDrag(event.x, event.y)
                    } else if (isSculpting) {
                        handleSculptDrag(event.x, event.y)
                    } else {
                        studioRenderer.orbitBy(dy * 0.45f, -dx * 0.45f)
                    }
                    lastX = event.x
                    lastY = event.y
                } else if (event.pointerCount >= 2) {
                    val dist = pinchDistance(event)
                    val midX = (event.getX(0) + event.getX(1)) * 0.5f
                    val midY = (event.getY(0) + event.getY(1)) * 0.5f
                    if (lastPinchDist > 1f) {
                        val ratio = lastPinchDist / max(1f, dist)
                        studioRenderer.zoomBy(ratio.coerceIn(0.92f, 1.08f))
                    }
                    studioRenderer.panBy(midX - lastMidX, midY - lastMidY)
                    lastPinchDist = dist
                    lastMidX = midX
                    lastMidY = midY
                }
            }

            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                val wasTap = movedDistance < 18f && !isDraggingGizmo && !isSculpting
                if (isDraggingGizmo) {
                    isDraggingGizmo = false
                    activeGizmoAxis = GizmoAxis.NONE
                    studioRenderer.highlightedAxis = GizmoAxis.NONE
                    onSceneChanged("Transform applied")
                } else if (isSculpting) {
                    isSculpting = false
                    lastSculptHitLocal = null
                    onSceneChanged("Sculpt stroke applied")
                } else if (wasTap && event.actionMasked == MotionEvent.ACTION_UP) {
                    handleTap(event.x, event.y)
                }
                lastPinchDist = 0f
            }
        }
        return true
    }

    private fun rayAt(x: Float, y: Float) = Math3D.screenToRay(
        x, y, studioRenderer.viewportWidth, studioRenderer.viewportHeight, studioRenderer.getInvVpMatrixCopy()
    )

    /** Axis parameter of the cursor ray, or null when the ray runs almost parallel to the axis (unstable). */
    private fun safeAxisParam(ray: com.blendx3d.studio.engine.Ray, origin: Vec3, axis: Vec3): Float? {
        if (abs(axis.normalized().dot(ray.direction.normalized())) > 0.996f) return null
        return Math3D.closestAxisParam(ray, origin, axis)
    }

    private fun beginGizmoDrag(x: Float, y: Float) {
        val active = scene.activeObject() ?: return
        val axis = hitTestGizmo(x, y)
        if (axis == GizmoAxis.NONE) return
        val tool = scene.activeTool
        val editing = scene.workspaceMode == WorkspaceMode.EDIT && active.type == SceneObjectType.MESH
        val selVerts = if (editing) active.mesh.getSelectedVertexIndices(scene.editSelectionMode) else emptySet<Int>()
        if (editing && selVerts.isEmpty()) return

        gizmoOrigin = studioRenderer.computeGizmoOrigin(active)
        dragAxes = studioRenderer.gizmoAxes(active)
        dragGizmoScale = studioRenderer.gizmoScale(gizmoOrigin)
        dragAxisIndex = when (axis) { GizmoAxis.X -> 0; GizmoAxis.Y -> 1; GizmoAxis.Z -> 2; else -> 0 }
        dragAxisDir = if (axis == GizmoAxis.ALL) Vec3() else dragAxes[dragAxisIndex]
        dragWorld = scene.worldMatrix(active)
        dragInvWorld = Math3D.invertMat4(dragWorld) ?: Math3D.identityMat4()
        dragStartPos = active.position.copyVec()
        dragStartRot = active.rotation.copyVec()
        dragStartScale = active.scale.copyVec()
        dragEditMode = editing
        dragStartVerts.clear()
        if (editing) for (vi in selVerts) dragStartVerts[vi] = active.mesh.vertices[vi].copyVec()

        history.record("${tool.displayName} ${axis.name}", scene)
        isDraggingGizmo = true
        activeGizmoAxis = axis
        studioRenderer.highlightedAxis = axis

        val ray = rayAt(x, y)
        if (tool == StudioTool.ROTATE) {
            val (u, w) = GizmoMath.planeBasis(dragAxisDir)
            dragPlaneU = u
            dragPlaneW = w
            val hit = GizmoMath.rayPlane(ray, gizmoOrigin, dragAxisDir)
            val ang = if (hit != null) GizmoMath.angleInPlane(hit - gizmoOrigin, u, w) else 0f
            dragStartAngle = ang
            dragPrevAngle = ang
            dragAccAngle = 0f
        } else if (axis == GizmoAxis.ALL) {
            val p0 = Math3D.projectToScreen(gizmoOrigin, studioRenderer.getVpMatrixCopy(), studioRenderer.viewportWidth, studioRenderer.viewportHeight)
            dragStartScreenDist = if (p0 != null) max(24f, sqrt((x - p0.x) * (x - p0.x) + (y - p0.y) * (y - p0.y))) else 60f
        } else {
            dragStartParam = safeAxisParam(ray, gizmoOrigin, dragAxisDir) ?: 0f
        }
    }

    private fun handleGizmoDrag(screenX: Float, screenY: Float) {
        synchronized(sceneLock) {
            val active = scene.activeObject() ?: return
            val ray = rayAt(screenX, screenY)
            val snap = studioRenderer.snapEnabled
            when (scene.activeTool) {
                StudioTool.MOVE -> {
                    var t = (safeAxisParam(ray, gizmoOrigin, dragAxisDir) ?: return) - dragStartParam
                    if (snap) t = Math.round(t / 0.25f) * 0.25f
                    applyMove(active, dragAxisDir * t)
                }
                StudioTool.ROTATE -> {
                    val hit = GizmoMath.rayPlane(ray, gizmoOrigin, dragAxisDir) ?: return
                    val ang = GizmoMath.angleInPlane(hit - gizmoOrigin, dragPlaneU, dragPlaneW)
                    dragAccAngle += GizmoMath.wrapPi(ang - dragPrevAngle)
                    dragPrevAngle = ang
                    var phi = dragAccAngle
                    if (snap) {
                        val step = Math3D.degToRad(5f)
                        phi = Math.round(phi / step) * step
                    }
                    applyRotate(active, phi)
                }
                StudioTool.SCALE -> {
                    var f: Float
                    if (activeGizmoAxis == GizmoAxis.ALL) {
                        val p0 = Math3D.projectToScreen(gizmoOrigin, studioRenderer.getVpMatrixCopy(), studioRenderer.viewportWidth, studioRenderer.viewportHeight) ?: return
                        val dist = sqrt((screenX - p0.x) * (screenX - p0.x) + (screenY - p0.y) * (screenY - p0.y))
                        f = dist / dragStartScreenDist
                    } else {
                        val t = safeAxisParam(ray, gizmoOrigin, dragAxisDir) ?: return
                        val minBase = 0.1f * dragGizmoScale
                        var base = dragStartParam
                        if (abs(base) < minBase) base = if (base < 0f) -minBase else minBase
                        f = t / base
                    }
                    f = f.coerceIn(0.01f, 100f)
                    if (snap) f = (Math.round(f / 0.1f) * 0.1f).coerceAtLeast(0.01f)
                    applyScale(active, f)
                }
                else -> {}
            }
        }
    }

    private fun applyMove(active: SceneObject, worldDelta: Vec3) {
        if (dragEditMode) {
            val local = Math3D.transformDirection(dragInvWorld, worldDelta)
            for ((vi, v0) in dragStartVerts) active.mesh.vertices[vi] = v0 + local
            active.invalidateMesh()
        } else {
            val parent = active.parentId?.let { scene.findById(it) }
            var local = worldDelta
            if (parent != null) {
                val inv = Math3D.invertMat4(scene.worldMatrix(parent))
                if (inv != null) local = Math3D.transformDirection(inv, worldDelta)
            }
            active.position = dragStartPos + local
        }
    }

    private fun applyRotate(active: SceneObject, phi: Float) {
        val rot = GizmoMath.axisAngle(dragAxisDir, phi)
        if (dragEditMode) {
            for ((vi, v0) in dragStartVerts) {
                val pw = Math3D.transformPoint(dragWorld, v0)
                val rotated = gizmoOrigin + GizmoMath.apply3(rot, pw - gizmoOrigin)
                active.mesh.vertices[vi] = Math3D.transformPoint(dragInvWorld, rotated)
            }
            active.invalidateMesh()
        } else {
            val parent = active.parentId?.let { scene.findById(it) }
            val pRot = if (parent != null) GizmoMath.mat3FromAxes(GizmoMath.axesOfMatrix(scene.worldMatrix(parent))) else GizmoMath.identity3()
            val worldStart = GizmoMath.mul3(pRot, GizmoMath.eulerToMat3(dragStartRot))
            val worldNew = GizmoMath.mul3(rot, worldStart)
            val local = GizmoMath.mul3(GizmoMath.transpose3(pRot), worldNew)
            val e = GizmoMath.mat3ToEuler(local)
            active.rotation.x = e.x
            active.rotation.y = e.y
            active.rotation.z = e.z
        }
    }

    private fun applyScale(active: SceneObject, f: Float) {
        val all = activeGizmoAxis == GizmoAxis.ALL
        if (dragEditMode) {
            for ((vi, v0) in dragStartVerts) {
                val rel = Math3D.transformPoint(dragWorld, v0) - gizmoOrigin
                val rel2 = if (all) rel * f else rel + dragAxisDir * ((f - 1f) * rel.dot(dragAxisDir))
                active.mesh.vertices[vi] = Math3D.transformPoint(dragInvWorld, gizmoOrigin + rel2)
            }
            active.invalidateMesh()
        } else if (all) {
            active.scale.x = (dragStartScale.x * f).coerceIn(0.001f, 1000f)
            active.scale.y = (dragStartScale.y * f).coerceIn(0.001f, 1000f)
            active.scale.z = (dragStartScale.z * f).coerceIn(0.001f, 1000f)
        } else {
            val objAxes = GizmoMath.axesOfMatrix(dragWorld)
            var k = 0
            var best = -1f
            for (i in 0 until 3) {
                val d = abs(objAxes[i].dot(dragAxisDir))
                if (d > best) { best = d; k = i }
            }
            val v = (GizmoMath.component(dragStartScale, k) * f).coerceIn(0.001f, 1000f)
            when (k) {
                0 -> active.scale.x = v
                1 -> active.scale.y = v
                else -> active.scale.z = v
            }
        }
    }

    private fun handleSculptDrag(screenX: Float, screenY: Float) {
        synchronized(sceneLock) {
            val active = scene.activeObject() ?: return
            if (active.type != SceneObjectType.MESH) return
            val hit = raycastActiveMeshLocal(screenX, screenY) ?: return
            val prev = lastSculptHitLocal ?: hit
            val delta = hit - prev
            SculptEngine.applyStroke(active.mesh, hit, delta, scene.sculptSettings)
            active.invalidateMesh()
            lastSculptHitLocal = hit
        }
    }

    private fun handleTap(screenX: Float, screenY: Float) {
        var msg: String? = null
        synchronized(sceneLock) {
            if (scene.activeTool == StudioTool.CURSOR) {
                val ray = Math3D.screenToRay(
                    screenX, screenY,
                    studioRenderer.viewportWidth, studioRenderer.viewportHeight,
                    studioRenderer.getInvVpMatrixCopy()
                )
                if (abs(ray.direction.y) > 1e-4f) {
                    val t = -ray.origin.y / ray.direction.y
                    if (t > 0f && t < 80f) {
                        scene.cursor3D = ray.origin + ray.direction * t
                        msg = "3D Cursor set (${"%.1f".format(scene.cursor3D.x)}, 0.0, ${"%.1f".format(scene.cursor3D.z)})"
                    }
                }
            } else if (scene.workspaceMode == WorkspaceMode.EDIT) {
                msg = pickEditElement(screenX, screenY)
            } else {
                msg = pickSceneObject(screenX, screenY)
            }
        }
        if (msg != null) onSceneChanged(msg!!)
    }

    private fun pickSceneObject(screenX: Float, screenY: Float): String? {
        val ray = Math3D.screenToRay(
            screenX, screenY,
            studioRenderer.viewportWidth, studioRenderer.viewportHeight,
            studioRenderer.getInvVpMatrixCopy()
        )
        val vp = studioRenderer.getVpMatrixCopy()
        var bestId: String? = null
        var bestDist = Float.POSITIVE_INFINITY

        for (obj in scene.objects) {
            if (!obj.visible) continue
            val worldMat = scene.worldMatrix(obj)
            if (obj.type == SceneObjectType.MESH) {
                val eval = obj.getEvaluatedMesh()
                val worldAabb = Math3D.transformAabb(eval.computeAabb(), worldMat)
                val boxHit = worldAabb.intersectRay(ray) ?: continue
                if (boxHit > bestDist) continue
                val invM = Math3D.invertMat4(worldMat) ?: continue
                val localOrigin = Math3D.transformPoint(invM, ray.origin)
                val localDir = Math3D.transformDirection(invM, ray.direction).normalized()
                val localRay = com.blendx3d.studio.engine.Ray(localOrigin, localDir)
                for ((i0, i1, i2) in eval.triangulateIndices()) {
                    val t = Math3D.rayTriangleIntersect(localRay, eval.vertices[i0], eval.vertices[i1], eval.vertices[i2])
                    if (t != null) {
                        val hitWorld = Math3D.transformPoint(worldMat, localOrigin + localDir * t)
                        val d = hitWorld.distanceTo(ray.origin)
                        if (d < bestDist) {
                            bestDist = d
                            bestId = obj.id
                        }
                    }
                }
            } else {
                val wp = scene.worldPosition(obj)
                val proj = Math3D.projectToScreen(wp, vp, studioRenderer.viewportWidth, studioRenderer.viewportHeight) ?: continue
                val dx = proj.x - screenX
                val dy = proj.y - screenY
                if (sqrt(dx * dx + dy * dy) < 55f) {
                    val d = wp.distanceTo(ray.origin)
                    if (d < bestDist) {
                        bestDist = d
                        bestId = obj.id
                    }
                }
            }
        }

        if (bestId != null) {
            scene.activeObjectId = bestId
            return "Selected ${scene.findById(bestId)?.name ?: "Object"}"
        }
        return null
    }

    private fun pickEditElement(screenX: Float, screenY: Float): String? {
        val active = scene.activeObject() ?: return null
        if (active.type != SceneObjectType.MESH) return null
        val mesh = active.mesh
        val worldMat = scene.worldMatrix(active)
        val vp = studioRenderer.getVpMatrixCopy()
        val w = studioRenderer.viewportWidth
        val h = studioRenderer.viewportHeight

        when (scene.editSelectionMode) {
            EditSelectionMode.VERTEX -> {
                var bestIdx = -1
                var bestPx = 56f
                for (i in mesh.vertices.indices) {
                    val wp = Math3D.transformPoint(worldMat, mesh.vertices[i])
                    val p = Math3D.projectToScreen(wp, vp, w, h) ?: continue
                    val d = sqrt((p.x - screenX) * (p.x - screenX) + (p.y - screenY) * (p.y - screenY))
                    if (d < bestPx) {
                        bestPx = d
                        bestIdx = i
                    }
                }
                if (bestIdx >= 0) {
                    if (!mesh.selectedVertices.add(bestIdx)) mesh.selectedVertices.remove(bestIdx)
                    return "Vertex #$bestIdx (${mesh.selectedVertices.size} selected)"
                }
            }
            EditSelectionMode.EDGE -> {
                var bestKey: Long? = null
                var bestPx = 42f
                for ((a, b) in mesh.getEdges()) {
                    val pa = Math3D.projectToScreen(Math3D.transformPoint(worldMat, mesh.vertices[a]), vp, w, h) ?: continue
                    val pb = Math3D.projectToScreen(Math3D.transformPoint(worldMat, mesh.vertices[b]), vp, w, h) ?: continue
                    val d = Math3D.pointToSegmentDist2D(screenX, screenY, pa.x, pa.y, pb.x, pb.y)
                    if (d < bestPx) {
                        bestPx = d
                        bestKey = EditableMesh.edgeKey(a, b)
                    }
                }
                if (bestKey != null) {
                    if (!mesh.selectedEdges.add(bestKey)) mesh.selectedEdges.remove(bestKey)
                    return "Edge toggled (${mesh.selectedEdges.size} selected)"
                }
            }
            EditSelectionMode.FACE -> {
                val ray = Math3D.screenToRay(screenX, screenY, w, h, studioRenderer.getInvVpMatrixCopy())
                val invM = Math3D.invertMat4(worldMat) ?: return null
                val localRay = com.blendx3d.studio.engine.Ray(
                    Math3D.transformPoint(invM, ray.origin),
                    Math3D.transformDirection(invM, ray.direction).normalized()
                )
                var bestFace = -1
                var bestT = Float.POSITIVE_INFINITY
                for (fi in mesh.faces.indices) {
                    val face = mesh.faces[fi]
                    if (face.size < 3) continue
                    val i0 = face[0]
                    for (k in 1 until face.size - 1) {
                        val t = Math3D.rayTriangleIntersect(localRay, mesh.vertices[i0], mesh.vertices[face[k]], mesh.vertices[face[k + 1]])
                        if (t != null && t < bestT) {
                            bestT = t
                            bestFace = fi
                        }
                    }
                }
                if (bestFace >= 0) {
                    if (!mesh.selectedFaces.add(bestFace)) mesh.selectedFaces.remove(bestFace)
                    return "Face #$bestFace (${mesh.selectedFaces.size} selected)"
                }
            }
        }
        return null
    }

    private fun raycastActiveMeshLocal(screenX: Float, screenY: Float): Vec3? {
        val active = scene.activeObject() ?: return null
        if (active.type != SceneObjectType.MESH) return null
        val worldMat = scene.worldMatrix(active)
        val invM = Math3D.invertMat4(worldMat) ?: return null
        val ray = Math3D.screenToRay(
            screenX, screenY,
            studioRenderer.viewportWidth, studioRenderer.viewportHeight,
            studioRenderer.getInvVpMatrixCopy()
        )
        val localOrigin = Math3D.transformPoint(invM, ray.origin)
        val localDir = Math3D.transformDirection(invM, ray.direction).normalized()
        val localRay = com.blendx3d.studio.engine.Ray(localOrigin, localDir)
        var bestT = Float.POSITIVE_INFINITY
        for ((i0, i1, i2) in active.mesh.triangulateIndices()) {
            val t = Math3D.rayTriangleIntersect(localRay, active.mesh.vertices[i0], active.mesh.vertices[i1], active.mesh.vertices[i2])
            if (t != null && t < bestT) bestT = t
        }
        return if (bestT < Float.POSITIVE_INFINITY) localOrigin + localDir * bestT else null
    }

    private fun hitTestGizmo(screenX: Float, screenY: Float): GizmoAxis {
        val active = scene.activeObject() ?: return GizmoAxis.NONE
        if (!active.visible) return GizmoAxis.NONE
        val origin = studioRenderer.computeGizmoOrigin(active)
        val axes = studioRenderer.gizmoAxes(active)
        val gs = studioRenderer.gizmoScale(origin)
        val tool = scene.activeTool
        val viewDir = (origin - studioRenderer.cameraPosition()).normalized()
        val vp = studioRenderer.getVpMatrixCopy()
        val w = studioRenderer.viewportWidth
        val h = studioRenderer.viewportHeight
        val p0 = Math3D.projectToScreen(origin, vp, w, h) ?: return GizmoAxis.NONE
        val density = resources.displayMetrics.density

        if (tool == StudioTool.SCALE) {
            val dc = sqrt((screenX - p0.x) * (screenX - p0.x) + (screenY - p0.y) * (screenY - p0.y))
            if (dc < 14f * density) return GizmoAxis.ALL
        }

        val len = 1.35f * gs
        var bestAxis = GizmoAxis.NONE
        var bestDist = 20f * density
        val names = arrayOf(GizmoAxis.X, GizmoAxis.Y, GizmoAxis.Z)
        for (k in 0 until 3) {
            val a = axes[k]
            var d = Float.POSITIVE_INFINITY
            if (tool == StudioTool.ROTATE) {
                val (u, v) = GizmoMath.planeBasis(a)
                val r = len * 0.85f
                var prev: Vec3? = null
                for (i in 0..48) {
                    val ang = (2.0 * Math.PI * i / 48.0).toFloat()
                    val pt = origin + u * (kotlin.math.cos(ang) * r) + v * (kotlin.math.sin(ang) * r)
                    val proj = Math3D.projectToScreen(pt, vp, w, h)
                    val pv = prev
                    if (proj != null && pv != null) {
                        d = minOf(d, Math3D.pointToSegmentDist2D(screenX, screenY, pv.x, pv.y, proj.x, proj.y))
                    }
                    prev = proj
                }
            } else {
                if (abs(a.dot(viewDir)) > 0.985f) continue
                val tip = Math3D.projectToScreen(origin + a * len, vp, w, h) ?: continue
                d = Math3D.pointToSegmentDist2D(screenX, screenY, p0.x, p0.y, tip.x, tip.y)
            }
            if (d < bestDist) {
                bestDist = d
                bestAxis = names[k]
            }
        }
        return bestAxis
    }

    private fun pinchDistance(e: MotionEvent): Float {
        val dx = e.getX(0) - e.getX(1)
        val dy = e.getY(0) - e.getY(1)
        return sqrt(dx * dx + dy * dy)
    }
}
