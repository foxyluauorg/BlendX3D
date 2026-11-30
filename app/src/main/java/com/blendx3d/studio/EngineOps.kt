package com.blendx3d.studio
import com.blendx3d.studio.mesh.*
import com.blendx3d.studio.engine.Vec3
object EngineOps {
 fun mesh(v: List<Vec3>, f: List<List<Int>>): EditableMesh {
  require(v.size in 1..30000 && f.size in 1..40000 && v.all { it.x.isFinite() && it.y.isFinite() && it.z.isFinite() })
  require(f.all { it.size in 3..64 && it.all { i -> i in v.indices } })
  return EditableMesh(v.toMutableList(),f.map { it.toMutableList() }.toMutableList())
 }
 fun edit(m: EditableMesh, op: String, selected: List<Int>, amount: Float): EditableMesh {
  require(amount.isFinite()); require(selected.all { it in m.faces.indices }); m.selectedFaces.addAll(selected)
  require(selected.size <= 5000)
  require(when(op){"extrude" -> selected.isNotEmpty() && MeshOperations.extrudeSelectedFaces(m,amount); "inset" -> selected.isNotEmpty() && MeshOperations.insetSelectedFaces(m,amount); else -> false})
  return m
 }
 fun skin(rest: List<Vec3>, matrices: List<FloatArray>, weights: List<List<Pair<Int,Float>>>): List<Vec3> {
  require(rest.size == weights.size && rest.size <= 30000 && matrices.size <= 256 && matrices.all { it.size==16 && it.all(Float::isFinite) })
  return rest.mapIndexed { i,v -> if(weights[i].isEmpty()) v else { var out=Vec3(); for((j,w) in weights[i]) { require(j in matrices.indices && w.isFinite() && w>=0); val m=matrices[j]; out += Vec3(m[0]*v.x+m[4]*v.y+m[8]*v.z+m[12],m[1]*v.x+m[5]*v.y+m[9]*v.z+m[13],m[2]*v.x+m[6]*v.y+m[10]*v.z+m[14])*w };out } }
 }
 fun gravity(pos: Vec3, vel: Vec3, dt: Float, g: Float): Pair<Vec3,Vec3> { require(dt.isFinite() && dt in 0f..0.1f && g.isFinite()); val v=vel+Vec3(0f,g*dt,0f); return Pair(pos+v*dt,v) }
}
