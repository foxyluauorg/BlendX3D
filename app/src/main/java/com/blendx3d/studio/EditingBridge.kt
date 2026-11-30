package com.blendx3d.studio
import org.json.*
import com.blendx3d.studio.mesh.*
import com.blendx3d.studio.engine.Vec3
internal object EditingBridge {
 private fun vec(a: JSONArray)=Vec3(a.getDouble(0).toFloat(),a.getDouble(1).toFloat(),a.getDouble(2).toFloat()).also { require(it.x.isFinite()&&it.y.isFinite()&&it.z.isFinite()) }
 private fun arr(v:Vec3)=JSONArray(listOf(v.x,v.y,v.z))
 private fun vectors(a:JSONArray)=List(a.length()){vec(a.getJSONArray(it))}
 private fun ints(a:JSONArray)=List(a.length()){a.getInt(it)}
 private fun mesh(a:JSONObject)=EngineOps.mesh(vectors(a.getJSONArray("v")),a.getJSONArray("f").let { f->List(f.length()){ints(f.getJSONArray(it))} })
 private fun result(m:EditableMesh):JSONObject { require(m.vertices.size<=100000 && m.faces.size<=150000); return JSONObject().put("v",JSONArray(m.vertices.map(::arr))).put("f",JSONArray(m.triangulateIndices().map{JSONArray(listOf(it.first,it.second,it.third))})).put("selected",JSONArray(m.selectedFaces.toList())) }
 fun execute(name:String,a:JSONObject):Any=when(name){
 "edit.mesh" -> result(EngineOps.edit(mesh(a),a.getString("op"),ints(a.getJSONArray("selected")),a.getDouble("amount").toFloat()))
 "edit.sculpt" -> {val m=mesh(a); SculptEngine.applyStroke(m,vec(a.getJSONArray("point")),Vec3(),SculptSettings(SculptBrushType.valueOf(a.getString("brush")),a.getDouble("radius").toFloat(),a.getDouble("strength").toFloat(),false,a.optBoolean("invert"))); JSONArray(m.vertices.map(::arr))}
 "edit.modifier" -> {val m=mesh(a); val type=ModifierType.valueOf(a.getString("type")); require(m.faces.size<=5000); result(ModifierStack.evaluate(m,listOf(MeshModifier("eval",type,subdivLevels=a.optInt("levels",1).coerceIn(1,2)))))}
 "edit.skin" -> {val w=a.getJSONArray("weights");val mat=a.getJSONArray("matrices"); JSONArray(EngineOps.skin(vectors(a.getJSONArray("rest")),List(mat.length()){i->mat.getJSONArray(i).let{j->FloatArray(j.length()){j.getDouble(it).toFloat()}}},List(w.length()){i->w.getJSONArray(i).let{j->List(j.length()){k->j.getJSONArray(k).let{Pair(it.getInt(0),it.getDouble(1).toFloat())}}}}).map(::arr))}
 "edit.gravity" -> {val dt=a.getDouble("dt").toFloat();val g=a.getDouble("g").toFloat();val b=a.getJSONArray("bodies");require(b.length()<=256);JSONArray(List(b.length()){i->val x=b.getJSONArray(i);val (p,v)=EngineOps.gravity(vec(x.getJSONArray(0)),vec(x.getJSONArray(1)),dt,g);JSONArray(listOf(arr(p),arr(v)))})}
 else -> error("unknown editing command")
 }
}
