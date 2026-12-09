package com.blendx3d.studio.physics

import com.blendx3d.studio.engine.Scene
import com.blendx3d.studio.engine.SceneObject
import com.blendx3d.studio.engine.SceneObjectType
import com.blendx3d.studio.engine.Vec3
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

enum class PhysicsBodyType(val displayName: String) {
    NONE("None"),
    DYNAMIC("Dynamic Rigid Body"),
    STATIC("Static Collider"),
    KINEMATIC("Kinematic")
}

data class PhysicsBody(
    var bodyType: PhysicsBodyType = PhysicsBodyType.NONE,
    var mass: Float = 1.0f,
    var restitution: Float = 0.45f,
    var friction: Float = 0.35f,
    var useGravity: Boolean = true,
    var velocity: Vec3 = Vec3(),
    var angularVelocity: Vec3 = Vec3()
) {
    fun deepCopy(): PhysicsBody = PhysicsBody(
        bodyType = bodyType,
        mass = mass,
        restitution = restitution,
        friction = friction,
        useGravity = useGravity,
        velocity = velocity.copyVec(),
        angularVelocity = angularVelocity.copyVec()
    )
}

class PhysicsEngine {
    private val initialPositions = HashMap<String, Vec3>()
    private val initialRotations = HashMap<String, Vec3>()
    var isRunning: Boolean = false
        private set

    fun start(scene: Scene) {
        if (!isRunning) {
            initialPositions.clear()
            initialRotations.clear()
            for (obj in scene.objects) {
                initialPositions[obj.id] = obj.position.copyVec()
                initialRotations[obj.id] = obj.rotation.copyVec()
                obj.physics.velocity = Vec3()
                obj.physics.angularVelocity = Vec3()
            }
            isRunning = true
        }
    }

    fun pause() {
        isRunning = false
    }

    fun reset(scene: Scene) {
        isRunning = false
        for (obj in scene.objects) {
            initialPositions[obj.id]?.let { obj.position.setFrom(it) }
            initialRotations[obj.id]?.let { obj.rotation.setFrom(it) }
            obj.physics.velocity = Vec3()
            obj.physics.angularVelocity = Vec3()
        }
    }

    fun step(scene: Scene, dtSeconds: Float) {
        if (!isRunning) return
        val dt = dtSeconds.coerceIn(0.001f, 0.033f)
        val gravity = Vec3(0f, -9.81f, 0f)
        val bodies = scene.objects.filter { it.visible && it.type == SceneObjectType.MESH && it.physics.bodyType != PhysicsBodyType.NONE }

        for (obj in bodies) {
            val pb = obj.physics
            if (pb.bodyType == PhysicsBodyType.DYNAMIC) {
                if (pb.useGravity) {
                    pb.velocity = pb.velocity + gravity * dt
                }
                obj.position = obj.position + pb.velocity * dt
                obj.rotation = obj.rotation + pb.angularVelocity * (dt * 57.2958f)

                val halfHeight = max(0.25f, abs(obj.scale.y))
                if (obj.position.y - halfHeight < 0f) {
                    obj.position.y = halfHeight
                    if (pb.velocity.y < 0f) {
                        pb.velocity.y = -pb.velocity.y * pb.restitution.coerceIn(0f, 0.98f)
                        if (abs(pb.velocity.y) < 0.15f) pb.velocity.y = 0f
                    }
                    val damp = (1f - pb.friction.coerceIn(0f, 0.95f) * dt * 8f).coerceIn(0.2f, 1f)
                    pb.velocity.x *= damp
                    pb.velocity.z *= damp
                    pb.angularVelocity = pb.angularVelocity * damp
                }
            }
        }

        for (i in 0 until bodies.size) {
            for (j in i + 1 until bodies.size) {
                resolvePair(bodies[i], bodies[j])
            }
        }
    }

    private fun resolvePair(a: SceneObject, b: SceneObject) {
        val pa = a.physics
        val pb = b.physics
        val aDyn = pa.bodyType == PhysicsBodyType.DYNAMIC
        val bDyn = pb.bodyType == PhysicsBodyType.DYNAMIC
        if (!aDyn && !bDyn) return

        val ra = max(0.35f, max(abs(a.scale.x), max(abs(a.scale.y), abs(a.scale.z))))
        val rb = max(0.35f, max(abs(b.scale.x), max(abs(b.scale.y), abs(b.scale.z))))
        val delta = b.position - a.position
        val dist = delta.length()
        val minDist = ra + rb
        if (dist >= minDist) return

        val normal = if (dist > 1e-4f) delta / dist else Vec3(0f, 1f, 0f)
        val penetration = minDist - dist

        val invMassA = if (aDyn) 1f / max(0.1f, pa.mass) else 0f
        val invMassB = if (bDyn) 1f / max(0.1f, pb.mass) else 0f
        val invMassSum = invMassA + invMassB
        if (invMassSum <= 1e-6f) return

        val correction = normal * (penetration / invMassSum)
        if (aDyn) a.position = a.position - correction * invMassA
        if (bDyn) b.position = b.position + correction * invMassB

        val relVel = pb.velocity - pa.velocity
        val velAlongNormal = relVel.dot(normal)
        if (velAlongNormal > 0f) return

        val e = min(pa.restitution, pb.restitution).coerceIn(0f, 0.95f)
        val impulseMag = -(1f + e) * velAlongNormal / invMassSum
        val impulse = normal * impulseMag
        if (aDyn) pa.velocity = pa.velocity - impulse * invMassA
        if (bDyn) pb.velocity = pb.velocity + impulse * invMassB
    }
}
