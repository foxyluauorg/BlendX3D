import com.blendx3d.studio.EngineOps
import com.blendx3d.studio.engine.Vec3
import com.blendx3d.studio.mesh.*
fun main(){
 fun mesh()=EngineOps.mesh(listOf(Vec3(),Vec3(1f,0f,0f),Vec3(0f,1f,0f)),listOf(listOf(0,1,2)))
 check(EngineOps.edit(mesh(),"extrude",listOf(0),1f).vertices.size==6)
 check(EngineOps.edit(mesh(),"inset",listOf(0),.25f).faces.size==4)
 val m=mesh();check(SculptEngine.applyStroke(m,Vec3(),Vec3(),SculptSettings(radius=2f)));check(m.vertices[0].z!=0f)
 check(ModifierStack.evaluate(mesh(),listOf(MeshModifier("s",ModifierType.SUBDIVISION))).faces.size>1)
 val mat=floatArrayOf(1f,0f,0f,0f,0f,1f,0f,0f,0f,0f,1f,0f,2f,0f,0f,1f)
 check(EngineOps.skin(listOf(Vec3()),listOf(mat),listOf(listOf(0 to 1f)))[0].x==2f)
 check(EngineOps.gravity(Vec3(),Vec3(),.1f,-10f).second.y==-1f)
 println("Kotlin engine operations passed")
}
