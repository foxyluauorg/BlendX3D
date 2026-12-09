package com.blendx3d.studio.render

import android.opengl.GLES20
import android.opengl.GLSurfaceView
import android.opengl.GLUtils
import android.opengl.Matrix
import com.blendx3d.studio.engine.GizmoAxis
import com.blendx3d.studio.engine.Math3D
import com.blendx3d.studio.engine.Scene
import com.blendx3d.studio.engine.SceneObject
import com.blendx3d.studio.engine.SceneObjectType
import com.blendx3d.studio.engine.ShadingMode
import com.blendx3d.studio.engine.Vec3
import com.blendx3d.studio.engine.WorkspaceMode
import com.blendx3d.studio.material.ProceduralTextureType
import com.blendx3d.studio.mesh.EditSelectionMode
import com.blendx3d.studio.physics.PhysicsEngine
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.sin

class StudioRenderer(
    private val scene: Scene,
    private val sceneLock: Any,
    private val physicsEngine: PhysicsEngine
) : GLSurfaceView.Renderer {

    private var pbrProgram = 0
    private var lineProgram = 0

    private var pbrMvpLoc = 0
    private var pbrModelLoc = 0
    private var pbrPosLoc = 0
    private var pbrNormLoc = 0
    private var pbrUvLoc = 0
    private var pbrCamPosLoc = 0
    private var pbrBaseColorLoc = 0
    private var pbrMetallicLoc = 0
    private var pbrRoughnessLoc = 0
    private var pbrEmissionLoc = 0
    private var pbrAlphaLoc = 0
    private var pbrUseTexLoc = 0
    private var pbrTexLoc = 0
    private var pbrSelectedLoc = 0
    private var pbrAmbientLoc = 0
    private var pbrLightCountLoc = 0
    private var pbrLightPosLoc = 0
    private var pbrLightColLoc = 0

    private var lineMvpLoc = 0
    private var linePosLoc = 0
    private var lineColorLoc = 0
    private var linePointSizeLoc = 0

    private val projectionMatrix = FloatArray(16)
    private val viewMatrix = FloatArray(16)
    private var vpMatrix = Math3D.identityMat4()
    private var invVpMatrix = Math3D.identityMat4()

    private var orbitYaw = -35f
    private var orbitPitch = 25f
    private var orbitDistance = 8.5f
    private var orbitTarget = Vec3(0f, 0.8f, 0f)
    private var currentCamPos = Vec3(5f, 4f, 6f)
    private var currentCamTarget = Vec3(0f, 0.8f, 0f)
    private var currentFov = 45f

    @Volatile var viewportWidth = 1
        private set
    @Volatile var viewportHeight = 1
        private set
    @Volatile var highlightedAxis: GizmoAxis = GizmoAxis.NONE
    @Volatile var localOrientation: Boolean = false
    @Volatile var snapEnabled: Boolean = false

    private val gizmoRenderer = GizmoRenderer()
    private val textureCache = HashMap<String, Pair<Int, Int>>()
    private var gridLinesX: FloatBuffer? = null
    private var gridLinesZ: FloatBuffer? = null
    private var gridLinesMajor: FloatBuffer? = null
    private var gridMajorCount = 0
    private var lastFrameNanos = 0L

    private val pbrVertexShader = """
        uniform mat4 uMvp;
        uniform mat4 uModel;
        attribute vec3 aPosition;
        attribute vec3 aNormal;
        attribute vec2 aUv;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec2 vUv;
        void main() {
            vec4 world = uModel * vec4(aPosition, 1.0);
            vWorldPos = world.xyz;
            vNormal = normalize(mat3(uModel) * aNormal);
            vUv = aUv;
            gl_Position = uMvp * vec4(aPosition, 1.0);
        }
    """.trimIndent()

    private val pbrFragmentShader = """
        precision mediump float;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec2 vUv;
        uniform vec3 uCamPos;
        uniform vec3 uBaseColor;
        uniform float uMetallic;
        uniform float uRoughness;
        uniform vec3 uEmission;
        uniform float uAlpha;
        uniform int uUseTex;
        uniform sampler2D uTexture;
        uniform float uSelected;
        uniform float uAmbient;
        uniform int uLightCount;
        uniform vec3 uLightPos[4];
        uniform vec3 uLightCol[4];
        void main() {
            vec3 albedo = uUseTex == 1 ? texture2D(uTexture, vUv).rgb : uBaseColor;
            vec3 N = normalize(vNormal);
            if (!gl_FrontFacing) N = -N;
            vec3 V = normalize(uCamPos - vWorldPos);
            vec3 color = albedo * uAmbient + uEmission;
            float rough = clamp(uRoughness, 0.05, 1.0);
            float shininess = (1.0 - rough) * 90.0 + 6.0;
            for (int i = 0; i < 4; i++) {
                if (i >= uLightCount) break;
                vec3 L = normalize(uLightPos[i] - vWorldPos);
                float ndl = max(dot(N, L), 0.0);
                vec3 H = normalize(L + V);
                float ndh = max(dot(N, H), 0.0);
                float spec = pow(ndh, shininess) * (0.25 + 0.75 * uMetallic);
                vec3 diff = albedo * (1.0 - uMetallic * 0.7) * ndl;
                vec3 specCol = mix(vec3(1.0), albedo, uMetallic) * spec;
                color += (diff + specCol) * uLightCol[i];
            }
            if (uSelected > 0.5) {
                float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5);
                color += vec3(0.96, 0.44, 0.12) * rim * 0.55;
            }
            color = color / (color + vec3(0.65));
            color = pow(clamp(color, 0.0, 1.0), vec3(0.85));
            gl_FragColor = vec4(color, uAlpha);
        }
    """.trimIndent()

    private val lineVertexShader = """
        uniform mat4 uMvp;
        uniform float uPointSize;
        attribute vec3 aPosition;
        void main() {
            gl_Position = uMvp * vec4(aPosition, 1.0);
            gl_PointSize = uPointSize;
        }
    """.trimIndent()

    private val lineFragmentShader = """
        precision mediump float;
        uniform vec4 uColor;
        void main() {
            gl_FragColor = uColor;
        }
    """.trimIndent()

    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        GLES20.glClearColor(0.235f, 0.235f, 0.235f, 1f)
        GLES20.glEnable(GLES20.GL_DEPTH_TEST)
        GLES20.glEnable(GLES20.GL_BLEND)
        GLES20.glBlendFunc(GLES20.GL_SRC_ALPHA, GLES20.GL_ONE_MINUS_SRC_ALPHA)

        textureCache.clear()
        pbrProgram = buildProgram(pbrVertexShader, pbrFragmentShader)
        lineProgram = buildProgram(lineVertexShader, lineFragmentShader)

        pbrMvpLoc = GLES20.glGetUniformLocation(pbrProgram, "uMvp")
        pbrModelLoc = GLES20.glGetUniformLocation(pbrProgram, "uModel")
        pbrPosLoc = GLES20.glGetAttribLocation(pbrProgram, "aPosition")
        pbrNormLoc = GLES20.glGetAttribLocation(pbrProgram, "aNormal")
        pbrUvLoc = GLES20.glGetAttribLocation(pbrProgram, "aUv")
        pbrCamPosLoc = GLES20.glGetUniformLocation(pbrProgram, "uCamPos")
        pbrBaseColorLoc = GLES20.glGetUniformLocation(pbrProgram, "uBaseColor")
        pbrMetallicLoc = GLES20.glGetUniformLocation(pbrProgram, "uMetallic")
        pbrRoughnessLoc = GLES20.glGetUniformLocation(pbrProgram, "uRoughness")
        pbrEmissionLoc = GLES20.glGetUniformLocation(pbrProgram, "uEmission")
        pbrAlphaLoc = GLES20.glGetUniformLocation(pbrProgram, "uAlpha")
        pbrUseTexLoc = GLES20.glGetUniformLocation(pbrProgram, "uUseTex")
        pbrTexLoc = GLES20.glGetUniformLocation(pbrProgram, "uTexture")
        pbrSelectedLoc = GLES20.glGetUniformLocation(pbrProgram, "uSelected")
        pbrAmbientLoc = GLES20.glGetUniformLocation(pbrProgram, "uAmbient")
        pbrLightCountLoc = GLES20.glGetUniformLocation(pbrProgram, "uLightCount")
        pbrLightPosLoc = GLES20.glGetUniformLocation(pbrProgram, "uLightPos")
        pbrLightColLoc = GLES20.glGetUniformLocation(pbrProgram, "uLightCol")

        lineMvpLoc = GLES20.glGetUniformLocation(lineProgram, "uMvp")
        linePosLoc = GLES20.glGetAttribLocation(lineProgram, "aPosition")
        lineColorLoc = GLES20.glGetUniformLocation(lineProgram, "uColor")
        linePointSizeLoc = GLES20.glGetUniformLocation(lineProgram, "uPointSize")

        buildGridBuffers()
        lastFrameNanos = System.nanoTime()
    }

    override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
        viewportWidth = max(1, width)
        viewportHeight = max(1, height)
        GLES20.glViewport(0, 0, viewportWidth, viewportHeight)
    }

    override fun onDrawFrame(gl: GL10?) {
        val now = System.nanoTime()
        val dt = ((now - lastFrameNanos) / 1_000_000_000.0).toFloat().coerceIn(0.001f, 0.05f)
        lastFrameNanos = now

        GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT or GLES20.GL_DEPTH_BUFFER_BIT)

        synchronized(sceneLock) {
            if (physicsEngine.isRunning) {
                physicsEngine.step(scene, dt)
            }
            updateCameraMatrices()
            if (scene.showGrid) {
                drawGrid()
            }
            drawSceneObjects()
            gizmoRenderer.drawCursor3D(lineProgram, lineMvpLoc, lineColorLoc, linePosLoc, vpMatrix, scene.cursor3D)

            val active = scene.activeObject()
            if (active != null && active.visible) {
                val gizmoOrigin = computeGizmoOrigin(active)
                gizmoRenderer.drawTransformGizmo(
                    lineProgram, lineMvpLoc, lineColorLoc, linePosLoc,
                    vpMatrix, gizmoOrigin, scene.activeTool, highlightedAxis, gizmoScale(gizmoOrigin),
                    gizmoAxes(active)
                )
            }
        }
    }

    /** Single source of truth for the on-screen gizmo size, shared by drawing, hit testing and dragging. */
    fun gizmoScale(origin: Vec3): Float {
        val dist = max(1.5f, origin.distanceTo(currentCamPos))
        return (dist * 0.16f).coerceIn(0.45f, 2.5f)
    }

    /** World-space gizmo axes: global (X/Y/Z) or the active object's local axes. */
    fun gizmoAxes(obj: SceneObject): Array<Vec3> {
        if (!localOrientation) return arrayOf(Vec3(1f, 0f, 0f), Vec3(0f, 1f, 0f), Vec3(0f, 0f, 1f))
        return com.blendx3d.studio.engine.GizmoMath.axesOfMatrix(scene.worldMatrix(obj))
    }

    fun cameraPosition(): Vec3 = currentCamPos.copyVec()

    fun computeGizmoOrigin(obj: SceneObject): Vec3 {
        val worldMat = scene.worldMatrix(obj)
        if (scene.workspaceMode == WorkspaceMode.EDIT && obj.type == SceneObjectType.MESH) {
            val selVerts = obj.mesh.getSelectedVertexIndices(scene.editSelectionMode)
            if (selVerts.isNotEmpty()) {
                var sum = Vec3()
                for (vi in selVerts) sum = sum + obj.mesh.vertices[vi]
                val localCenter = sum / selVerts.size.toFloat()
                return Math3D.transformPoint(worldMat, localCenter)
            }
        }
        return Math3D.transformPoint(worldMat, Vec3())
    }

    private fun updateCameraMatrices() {
        val aspect = viewportWidth.toFloat() / max(1, viewportHeight).toFloat()
        val camObj = if (scene.useSceneCamera) scene.findById(scene.activeCameraId) else null
        if (camObj != null && camObj.type == SceneObjectType.CAMERA) {
            currentFov = camObj.cameraFov.coerceIn(20f, 110f)
            val wm = scene.worldMatrix(camObj)
            currentCamPos = Math3D.transformPoint(wm, Vec3())
            val forward = Math3D.transformDirection(wm, Vec3(0f, 0f, -1f)).normalized()
            currentCamTarget = currentCamPos + forward * 5f
        } else {
            currentFov = 45f
            val pitchRad = Math3D.degToRad(orbitPitch)
            val yawRad = Math3D.degToRad(orbitYaw)
            val cx = orbitTarget.x + orbitDistance * cos(pitchRad) * sin(yawRad)
            val cy = orbitTarget.y + orbitDistance * sin(pitchRad)
            val cz = orbitTarget.z + orbitDistance * cos(pitchRad) * cos(yawRad)
            currentCamPos = Vec3(cx, cy, cz)
            currentCamTarget = orbitTarget.copyVec()
        }
        Matrix.perspectiveM(projectionMatrix, 0, currentFov, aspect, 0.1f, 150f)
        Matrix.setLookAtM(
            viewMatrix, 0,
            currentCamPos.x, currentCamPos.y, currentCamPos.z,
            currentCamTarget.x, currentCamTarget.y, currentCamTarget.z,
            0f, 1f, 0f
        )
        vpMatrix = Math3D.multiplyMat4(projectionMatrix, viewMatrix)
        invVpMatrix = Math3D.invertMat4(vpMatrix) ?: Math3D.identityMat4()
    }

    private fun drawGrid() {
        GLES20.glUseProgram(lineProgram)
        GLES20.glUniformMatrix4fv(lineMvpLoc, 1, false, vpMatrix, 0)
        GLES20.glUniform1f(linePointSizeLoc, 1f)
        GLES20.glLineWidth(1.5f)
        gridLinesMajor?.let {
            GLES20.glUniform4f(lineColorLoc, 0.31f, 0.31f, 0.31f, 1f)
            GLES20.glEnableVertexAttribArray(linePosLoc)
            GLES20.glVertexAttribPointer(linePosLoc, 3, GLES20.GL_FLOAT, false, 0, it)
            GLES20.glDrawArrays(GLES20.GL_LINES, 0, gridMajorCount)
            GLES20.glDisableVertexAttribArray(linePosLoc)
        }
        GLES20.glLineWidth(2.6f)
        gridLinesX?.let {
            GLES20.glUniform4f(lineColorLoc, 0.80f, 0.25f, 0.25f, 1f)
            GLES20.glEnableVertexAttribArray(linePosLoc)
            GLES20.glVertexAttribPointer(linePosLoc, 3, GLES20.GL_FLOAT, false, 0, it)
            GLES20.glDrawArrays(GLES20.GL_LINES, 0, 2)
            GLES20.glDisableVertexAttribArray(linePosLoc)
        }
        gridLinesZ?.let {
            GLES20.glUniform4f(lineColorLoc, 0.25f, 0.65f, 0.32f, 1f)
            GLES20.glEnableVertexAttribArray(linePosLoc)
            GLES20.glVertexAttribPointer(linePosLoc, 3, GLES20.GL_FLOAT, false, 0, it)
            GLES20.glDrawArrays(GLES20.GL_LINES, 0, 2)
            GLES20.glDisableVertexAttribArray(linePosLoc)
        }
    }

    private fun drawSceneObjects() {
        val lights = scene.objects.filter { it.visible && it.type == SceneObjectType.LIGHT }.take(4)
        val lightCount = if (lights.isNotEmpty()) lights.size else 1
        val lightPosArr = FloatArray(12)
        val lightColArr = FloatArray(12)
        if (lights.isNotEmpty()) {
            for (i in lights.indices) {
                val p = scene.worldPosition(lights[i])
                lightPosArr[i * 3] = p.x
                lightPosArr[i * 3 + 1] = p.y
                lightPosArr[i * 3 + 2] = p.z
                val intensity = lights[i].lightIntensity
                lightColArr[i * 3] = lights[i].lightColor.x * intensity
                lightColArr[i * 3 + 1] = lights[i].lightColor.y * intensity
                lightColArr[i * 3 + 2] = lights[i].lightColor.z * intensity
            }
        } else {
            lightPosArr[0] = 5f; lightPosArr[1] = 7f; lightPosArr[2] = 5f
            lightColArr[0] = 1.2f; lightColArr[1] = 1.15f; lightColArr[2] = 1.1f
        }

        for (obj in scene.objects) {
            if (!obj.visible) continue
            val isSelected = obj.id == scene.activeObjectId
            val worldMat = scene.worldMatrix(obj)

            when (obj.type) {
                SceneObjectType.LIGHT -> {
                    gizmoRenderer.drawLightIcon(lineProgram, lineMvpLoc, lineColorLoc, linePosLoc, vpMatrix, scene.worldPosition(obj), isSelected)
                }
                SceneObjectType.CAMERA -> {
                    if (!scene.useSceneCamera || obj.id != scene.activeCameraId) {
                        gizmoRenderer.drawCameraIcon(lineProgram, lineMvpLoc, lineColorLoc, linePosLoc, vpMatrix, worldMat, isSelected)
                    }
                }
                SceneObjectType.EMPTY -> {
                    gizmoRenderer.drawCursor3D(lineProgram, lineMvpLoc, lineColorLoc, linePosLoc, vpMatrix, scene.worldPosition(obj))
                }
                SceneObjectType.MESH -> {
                    drawMeshObject(obj, worldMat, isSelected, lightCount, lightPosArr, lightColArr)
                }
            }
        }
    }

    private fun drawMeshObject(
        obj: SceneObject,
        worldMat: FloatArray,
        isSelected: Boolean,
        lightCount: Int,
        lightPosArr: FloatArray,
        lightColArr: FloatArray
    ) {
        val buffers = obj.getRenderBuffers()
        val mvp = Math3D.multiplyMat4(vpMatrix, worldMat)

        if (scene.shadingMode != ShadingMode.WIREFRAME && buffers.triangleVertexCount > 0) {
            GLES20.glUseProgram(pbrProgram)
            GLES20.glUniformMatrix4fv(pbrMvpLoc, 1, false, mvp, 0)
            GLES20.glUniformMatrix4fv(pbrModelLoc, 1, false, worldMat, 0)
            GLES20.glUniform3f(pbrCamPosLoc, currentCamPos.x, currentCamPos.y, currentCamPos.z)
            GLES20.glUniform1f(pbrAmbientLoc, scene.renderSettings.ambientStrength)
            GLES20.glUniform1i(pbrLightCountLoc, lightCount)
            GLES20.glUniform3fv(pbrLightPosLoc, 4, lightPosArr, 0)
            GLES20.glUniform3fv(pbrLightColLoc, 4, lightColArr, 0)
            GLES20.glUniform1f(pbrSelectedLoc, if (isSelected) 1f else 0f)

            val mat = obj.material
            if (scene.shadingMode == ShadingMode.SOLID) {
                GLES20.glUniform3f(pbrBaseColorLoc, 0.72f, 0.75f, 0.80f)
                GLES20.glUniform1f(pbrMetallicLoc, 0.05f)
                GLES20.glUniform1f(pbrRoughnessLoc, 0.55f)
                GLES20.glUniform3f(pbrEmissionLoc, 0f, 0f, 0f)
                GLES20.glUniform1f(pbrAlphaLoc, 1f)
                GLES20.glUniform1i(pbrUseTexLoc, 0)
            } else {
                GLES20.glUniform3f(pbrBaseColorLoc, mat.baseColor.x, mat.baseColor.y, mat.baseColor.z)
                GLES20.glUniform1f(pbrMetallicLoc, mat.metallic)
                GLES20.glUniform1f(pbrRoughnessLoc, mat.roughness)
                GLES20.glUniform3f(
                    pbrEmissionLoc,
                    mat.emissionColor.x * mat.emissionStrength,
                    mat.emissionColor.y * mat.emissionStrength,
                    mat.emissionColor.z * mat.emissionStrength
                )
                GLES20.glUniform1f(pbrAlphaLoc, mat.alpha.coerceIn(0.15f, 1f))
                if (mat.textureType != ProceduralTextureType.NONE) {
                    val texId = getOrCreateTexture(obj)
                    GLES20.glActiveTexture(GLES20.GL_TEXTURE0)
                    GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, texId)
                    GLES20.glUniform1i(pbrTexLoc, 0)
                    GLES20.glUniform1i(pbrUseTexLoc, 1)
                } else {
                    GLES20.glUniform1i(pbrUseTexLoc, 0)
                }
            }

            val posBuf = toFloatBuffer(buffers.positions)
            val normBuf = toFloatBuffer(buffers.normals)
            val uvBuf = toFloatBuffer(buffers.uvs)
            GLES20.glEnableVertexAttribArray(pbrPosLoc)
            GLES20.glVertexAttribPointer(pbrPosLoc, 3, GLES20.GL_FLOAT, false, 0, posBuf)
            GLES20.glEnableVertexAttribArray(pbrNormLoc)
            GLES20.glVertexAttribPointer(pbrNormLoc, 3, GLES20.GL_FLOAT, false, 0, normBuf)
            GLES20.glEnableVertexAttribArray(pbrUvLoc)
            GLES20.glVertexAttribPointer(pbrUvLoc, 2, GLES20.GL_FLOAT, false, 0, uvBuf)
            GLES20.glDrawArrays(GLES20.GL_TRIANGLES, 0, buffers.triangleVertexCount)
            GLES20.glDisableVertexAttribArray(pbrPosLoc)
            GLES20.glDisableVertexAttribArray(pbrNormLoc)
            GLES20.glDisableVertexAttribArray(pbrUvLoc)
        }

        val drawWire = scene.shadingMode == ShadingMode.WIREFRAME || scene.showWireOverlay || (isSelected && scene.workspaceMode == WorkspaceMode.EDIT)
        if (drawWire && buffers.wireVertexCount > 0) {
            GLES20.glUseProgram(lineProgram)
            GLES20.glUniformMatrix4fv(lineMvpLoc, 1, false, mvp, 0)
            GLES20.glUniform1f(linePointSizeLoc, 1f)
            GLES20.glLineWidth(if (isSelected) 2.2f else 1.4f)
            if (isSelected) {
                GLES20.glUniform4f(lineColorLoc, 0.98f, 0.52f, 0.14f, 0.9f)
            } else {
                GLES20.glUniform4f(lineColorLoc, 0.15f, 0.16f, 0.20f, 0.7f)
            }
            val wb = toFloatBuffer(buffers.wireVertices)
            GLES20.glEnableVertexAttribArray(linePosLoc)
            GLES20.glVertexAttribPointer(linePosLoc, 3, GLES20.GL_FLOAT, false, 0, wb)
            GLES20.glDrawArrays(GLES20.GL_LINES, 0, buffers.wireVertexCount)
            GLES20.glDisableVertexAttribArray(linePosLoc)
        }

        if (isSelected && scene.workspaceMode == WorkspaceMode.EDIT) {
            drawEditModeOverlay(obj, mvp)
        }
    }

    private fun drawEditModeOverlay(obj: SceneObject, mvp: FloatArray) {
        val mesh = obj.mesh
        GLES20.glUseProgram(lineProgram)
        GLES20.glUniformMatrix4fv(lineMvpLoc, 1, false, mvp, 0)

        if (scene.editSelectionMode == EditSelectionMode.FACE && mesh.selectedFaces.isNotEmpty()) {
            val triCoords = ArrayList<Float>()
            for (fi in mesh.selectedFaces) {
                if (fi !in mesh.faces.indices) continue
                val face = mesh.faces[fi]
                if (face.size < 3) continue
                val i0 = face[0]
                for (k in 1 until face.size - 1) {
                    val i1 = face[k]
                    val i2 = face[k + 1]
                    if (i0 in mesh.vertices.indices && i1 in mesh.vertices.indices && i2 in mesh.vertices.indices) {
                        val a = mesh.vertices[i0]; val b = mesh.vertices[i1]; val c = mesh.vertices[i2]
                        triCoords.add(a.x); triCoords.add(a.y); triCoords.add(a.z)
                        triCoords.add(b.x); triCoords.add(b.y); triCoords.add(b.z)
                        triCoords.add(c.x); triCoords.add(c.y); triCoords.add(c.z)
                    }
                }
            }
            if (triCoords.isNotEmpty()) {
                GLES20.glUniform4f(lineColorLoc, 1.0f, 0.50f, 0.12f, 0.45f)
                val tb = toFloatBuffer(triCoords.toFloatArray())
                GLES20.glEnableVertexAttribArray(linePosLoc)
                GLES20.glVertexAttribPointer(linePosLoc, 3, GLES20.GL_FLOAT, false, 0, tb)
                GLES20.glDrawArrays(GLES20.GL_TRIANGLES, 0, triCoords.size / 3)
                GLES20.glDisableVertexAttribArray(linePosLoc)
            }
        }

        if (scene.editSelectionMode == EditSelectionMode.EDGE && mesh.selectedEdges.isNotEmpty()) {
            val edgeCoords = ArrayList<Float>()
            for (ek in mesh.selectedEdges) {
                val (a, b) = com.blendx3d.studio.mesh.EditableMesh.edgePair(ek)
                if (a in mesh.vertices.indices && b in mesh.vertices.indices) {
                    val va = mesh.vertices[a]; val vb = mesh.vertices[b]
                    edgeCoords.add(va.x); edgeCoords.add(va.y); edgeCoords.add(va.z)
                    edgeCoords.add(vb.x); edgeCoords.add(vb.y); edgeCoords.add(vb.z)
                }
            }
            if (edgeCoords.isNotEmpty()) {
                GLES20.glDisable(GLES20.GL_DEPTH_TEST)
                GLES20.glLineWidth(6f)
                GLES20.glUniform4f(lineColorLoc, 1.0f, 0.65f, 0.10f, 1f)
                val eb = toFloatBuffer(edgeCoords.toFloatArray())
                GLES20.glEnableVertexAttribArray(linePosLoc)
                GLES20.glVertexAttribPointer(linePosLoc, 3, GLES20.GL_FLOAT, false, 0, eb)
                GLES20.glDrawArrays(GLES20.GL_LINES, 0, edgeCoords.size / 3)
                GLES20.glDisableVertexAttribArray(linePosLoc)
                GLES20.glEnable(GLES20.GL_DEPTH_TEST)
            }
        }

        if (scene.editSelectionMode == EditSelectionMode.VERTEX && mesh.vertices.isNotEmpty()) {
            val allPts = FloatArray(mesh.vertices.size * 3)
            for (i in mesh.vertices.indices) {
                allPts[i * 3] = mesh.vertices[i].x
                allPts[i * 3 + 1] = mesh.vertices[i].y
                allPts[i * 3 + 2] = mesh.vertices[i].z
            }
            GLES20.glDisable(GLES20.GL_DEPTH_TEST)
            GLES20.glUniform1f(linePointSizeLoc, 10f)
            GLES20.glUniform4f(lineColorLoc, 0.85f, 0.88f, 0.92f, 0.9f)
            val pb = toFloatBuffer(allPts)
            GLES20.glEnableVertexAttribArray(linePosLoc)
            GLES20.glVertexAttribPointer(linePosLoc, 3, GLES20.GL_FLOAT, false, 0, pb)
            GLES20.glDrawArrays(GLES20.GL_POINTS, 0, mesh.vertices.size)
            GLES20.glDisableVertexAttribArray(linePosLoc)

            if (mesh.selectedVertices.isNotEmpty()) {
                val selPts = ArrayList<Float>()
                for (vi in mesh.selectedVertices) {
                    if (vi in mesh.vertices.indices) {
                        selPts.add(mesh.vertices[vi].x); selPts.add(mesh.vertices[vi].y); selPts.add(mesh.vertices[vi].z)
                    }
                }
                if (selPts.isNotEmpty()) {
                    GLES20.glUniform1f(linePointSizeLoc, 16f)
                    GLES20.glUniform4f(lineColorLoc, 1.0f, 0.55f, 0.10f, 1f)
                    val sb = toFloatBuffer(selPts.toFloatArray())
                    GLES20.glEnableVertexAttribArray(linePosLoc)
                    GLES20.glVertexAttribPointer(linePosLoc, 3, GLES20.GL_FLOAT, false, 0, sb)
                    GLES20.glDrawArrays(GLES20.GL_POINTS, 0, selPts.size / 3)
                    GLES20.glDisableVertexAttribArray(linePosLoc)
                }
            }
            GLES20.glEnable(GLES20.GL_DEPTH_TEST)
        }
    }

    private fun getOrCreateTexture(obj: SceneObject): Int {
        val mat = obj.material
        val cached = textureCache[obj.id]
        if (cached != null && cached.second == mat.textureVersion) {
            return cached.first
        }
        val texId = cached?.first ?: run {
            val ids = IntArray(1)
            GLES20.glGenTextures(1, ids, 0)
            ids[0]
        }
        val bmp = mat.generateTextureBitmap(128)
        GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, texId)
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR)
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR)
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_REPEAT)
        GLES20.glTexParameteri(GLES20.GL_TEXTURE_2D, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_REPEAT)
        GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, bmp, 0)
        bmp.recycle()
        textureCache[obj.id] = Pair(texId, mat.textureVersion)
        return texId
    }

    private fun buildGridBuffers() {
        val list = ArrayList<Float>()
        for (i in -12..12) {
            if (i == 0) continue
            list.add(i.toFloat()); list.add(0f); list.add(-12f)
            list.add(i.toFloat()); list.add(0f); list.add(12f)
            list.add(-12f); list.add(0f); list.add(i.toFloat())
            list.add(12f); list.add(0f); list.add(i.toFloat())
        }
        gridMajorCount = list.size / 3
        gridLinesMajor = toFloatBuffer(list.toFloatArray())
        gridLinesX = toFloatBuffer(floatArrayOf(-12f, 0f, 0f, 12f, 0f, 0f))
        gridLinesZ = toFloatBuffer(floatArrayOf(0f, 0f, -12f, 0f, 0f, 12f))
    }

    private fun buildProgram(vs: String, fs: String): Int {
        val v = compileShader(GLES20.GL_VERTEX_SHADER, vs)
        val f = compileShader(GLES20.GL_FRAGMENT_SHADER, fs)
        val prog = GLES20.glCreateProgram()
        GLES20.glAttachShader(prog, v)
        GLES20.glAttachShader(prog, f)
        GLES20.glLinkProgram(prog)
        return prog
    }

    private fun compileShader(type: Int, src: String): Int {
        val s = GLES20.glCreateShader(type)
        GLES20.glShaderSource(s, src)
        GLES20.glCompileShader(s)
        return s
    }

    private fun toFloatBuffer(arr: FloatArray): FloatBuffer =
        ByteBuffer.allocateDirect(arr.size * 4).order(ByteOrder.nativeOrder()).asFloatBuffer().apply {
            put(arr)
            position(0)
        }

    fun orbitBy(dPitch: Float, dYaw: Float) {
        synchronized(sceneLock) {
            scene.useSceneCamera = false
            orbitPitch = (orbitPitch + dPitch).coerceIn(-85f, 85f)
            orbitYaw += dYaw
        }
    }

    fun panBy(dx: Float, dy: Float) {
        synchronized(sceneLock) {
            scene.useSceneCamera = false
            val yawRad = Math3D.degToRad(orbitYaw)
            val right = Vec3(cos(yawRad), 0f, -sin(yawRad))
            val up = Vec3(0f, 1f, 0f)
            val speed = orbitDistance * 0.002f
            orbitTarget = orbitTarget - right * (dx * speed) + up * (dy * speed)
        }
    }

    fun zoomBy(factor: Float) {
        synchronized(sceneLock) {
            scene.useSceneCamera = false
            orbitDistance = (orbitDistance * factor).coerceIn(1.8f, 45f)
        }
    }

    fun setViewPreset(yaw: Float, pitch: Float) {
        synchronized(sceneLock) {
            scene.useSceneCamera = false
            orbitYaw = yaw
            orbitPitch = pitch
        }
    }

    /** Current camera yaw and pitch in degrees (for the navigation gizmo). */
    fun viewAngles(): Pair<Float, Float> = synchronized(sceneLock) { Pair(orbitYaw, orbitPitch) }

    fun resetView() {
        synchronized(sceneLock) {
            scene.useSceneCamera = false
            orbitYaw = -35f
            orbitPitch = 25f
            orbitDistance = 8.5f
            orbitTarget = Vec3(0f, 0.8f, 0f)
        }
    }

    fun getVpMatrixCopy(): FloatArray = synchronized(sceneLock) { vpMatrix.copyOf() }
    fun getInvVpMatrixCopy(): FloatArray = synchronized(sceneLock) { invVpMatrix.copyOf() }
    fun getCameraSnapshot(): Triple<Vec3, Vec3, Float> = synchronized(sceneLock) {
        Triple(currentCamPos.copyVec(), currentCamTarget.copyVec(), currentFov)
    }
}
