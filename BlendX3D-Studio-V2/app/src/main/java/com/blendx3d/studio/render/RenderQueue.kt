package com.blendx3d.studio.render

import android.content.Context
import android.graphics.Bitmap
import com.blendx3d.studio.engine.Scene
import com.blendx3d.studio.engine.Vec3
import com.blendx3d.studio.io.PublicStorage
import com.blendx3d.studio.material.TextureIO
import java.io.File
import java.util.concurrent.CancellationException

enum class RenderJobStatus { QUEUED, RUNNING, DONE, FAILED, CANCELLED }

class RenderJob(
    val id: Int,
    val name: String,
    val scene: Scene,
    val camPos: Vec3,
    val camTarget: Vec3,
    val fov: Float
) {
    @Volatile var status: RenderJobStatus = RenderJobStatus.QUEUED
    @Volatile var progress: Int = 0
    @Volatile var output: String = ""
    @Volatile var error: String = ""
    @Volatile var cancelRequested: Boolean = false
    val width: Int get() = scene.renderSettings.width
    val height: Int get() = scene.renderSettings.height
}

/** Sequential background render queue. Finished frames are written to the gallery (Pictures/BlendX3D). */
object RenderQueue {
    private val lock = Any()
    private val jobs = ArrayList<RenderJob>()
    private var nextId = 1
    private var worker: Thread? = null

    @Volatile var onChanged: (() -> Unit)? = null

    fun snapshot(): List<RenderJob> = synchronized(lock) { ArrayList(jobs) }

    fun enqueue(context: Context, scene: Scene, camPos: Vec3, camTarget: Vec3, fov: Float, label: String): RenderJob {
        val appCtx = context.applicationContext
        val job: RenderJob
        synchronized(lock) {
            job = RenderJob(nextId++, label, scene, camPos, camTarget, fov)
            jobs.add(job)
        }
        notifyChanged()
        startWorker(appCtx)
        return job
    }

    fun cancel(id: Int) {
        synchronized(lock) {
            val job = jobs.firstOrNull { it.id == id } ?: return
            if (job.status == RenderJobStatus.QUEUED) job.status = RenderJobStatus.CANCELLED
            else if (job.status == RenderJobStatus.RUNNING) job.cancelRequested = true
        }
        notifyChanged()
    }

    fun clearFinished() {
        synchronized(lock) {
            jobs.removeAll { it.status == RenderJobStatus.DONE || it.status == RenderJobStatus.FAILED || it.status == RenderJobStatus.CANCELLED }
        }
        notifyChanged()
    }

    private fun notifyChanged() {
        onChanged?.invoke()
    }

    private fun nextQueued(): RenderJob? = synchronized(lock) {
        jobs.firstOrNull { it.status == RenderJobStatus.QUEUED }
    }

    private fun startWorker(appCtx: Context) {
        synchronized(lock) {
            if (worker?.isAlive == true) return
            val t = Thread {
                while (true) {
                    val job = nextQueued()
                    if (job == null) {
                        synchronized(lock) {
                            if (jobs.none { it.status == RenderJobStatus.QUEUED }) {
                                worker = null
                                return@Thread
                            }
                        }
                        continue
                    }
                    runJob(appCtx, job)
                }
            }
            t.isDaemon = true
            worker = t
            t.start()
        }
    }

    private fun runJob(appCtx: Context, job: RenderJob) {
        job.status = RenderJobStatus.RUNNING
        notifyChanged()
        try {
            val bmp: Bitmap = RaytraceRenderer.render(
                job.scene, job.camPos, job.camTarget, job.fov,
                onProgress = { pct ->
                    job.progress = pct
                    notifyChanged()
                },
                shouldCancel = { job.cancelRequested }
            )
            val file = "BlendX3D_${PublicStorage.safeName(job.name)}_${System.currentTimeMillis()}.png"
            val bytes = TextureIO.pngBytes(bmp)
            job.output = PublicStorage.saveBytes(appCtx, file, "image/png", bytes, pictures = true)
            try {
                val dir = File(appCtx.filesDir, "renders").apply { mkdirs() }
                File(dir, file).writeBytes(bytes)
            } catch (_: Exception) {
            }
            job.progress = 100
            job.status = RenderJobStatus.DONE
        } catch (e: CancellationException) {
            job.status = RenderJobStatus.CANCELLED
        } catch (e: Throwable) {
            job.error = e.message ?: e.javaClass.simpleName
            job.status = RenderJobStatus.FAILED
        }
        notifyChanged()
    }
}
