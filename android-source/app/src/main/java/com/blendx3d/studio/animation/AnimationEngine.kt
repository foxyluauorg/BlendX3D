package com.blendx3d.studio.animation

import com.blendx3d.studio.engine.Vec3
import com.blendx3d.studio.nativecore.NativeGeometry

data class Keyframe(
    val frame: Int,
    var position: Vec3,
    var rotation: Vec3,
    var scale: Vec3
) {
    fun deepCopy(): Keyframe = Keyframe(
        frame = frame,
        position = position.copyVec(),
        rotation = rotation.copyVec(),
        scale = scale.copyVec()
    )
}

object AnimationEngine {

    fun evaluateTransform(
        keyframes: Map<Int, Keyframe>,
        frame: Int
    ): Triple<Vec3, Vec3, Vec3>? {
        if (keyframes.isEmpty()) return null
        val exact = keyframes[frame]
        if (exact != null) {
            return Triple(exact.position.copyVec(), exact.rotation.copyVec(), exact.scale.copyVec())
        }
        val sortedFrames = keyframes.keys.sorted()
        if (frame <= sortedFrames.first()) {
            val first = keyframes[sortedFrames.first()]!!
            return Triple(first.position.copyVec(), first.rotation.copyVec(), first.scale.copyVec())
        }
        if (frame >= sortedFrames.last()) {
            val last = keyframes[sortedFrames.last()]!!
            return Triple(last.position.copyVec(), last.rotation.copyVec(), last.scale.copyVec())
        }
        var prevFrame = sortedFrames.first()
        var nextFrame = sortedFrames.last()
        for (f in sortedFrames) {
            if (f < frame) prevFrame = f
            if (f > frame) {
                nextFrame = f
                break
            }
        }
        val k0 = keyframes[prevFrame]!!
        val k1 = keyframes[nextFrame]!!
        val rawT = (frame - prevFrame).toFloat() / (nextFrame - prevFrame).toFloat()
        if (NativeGeometry.hasRust) {
            val keys = NativeGeometry.pack(listOf(k0.position, k0.rotation, k0.scale,
                k1.position, k1.rotation, k1.scale))
            NativeGeometry.nativeEdit(2, keys, null, null, floatArrayOf(rawT))?.let {
                return Triple(NativeGeometry.vector(it, 0), NativeGeometry.vector(it, 1),
                    NativeGeometry.vector(it, 2))
            }
        }
        val smoothT = rawT * rawT * (3f - 2f * rawT)
        return Triple(
            k0.position.lerp(k1.position, smoothT),
            k0.rotation.lerp(k1.rotation, smoothT),
            k0.scale.lerp(k1.scale, smoothT)
        )
    }
}
