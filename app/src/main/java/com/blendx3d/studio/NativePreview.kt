package com.blendx3d.studio

import android.content.Context
import android.opengl.GLES30 as G
import android.opengl.GLSurfaceView
import android.opengl.Matrix
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.opengles.GL10

/** Optional read-only GLES preview. HTML remains the editing authority. */
internal class NativePreview(context: Context, meshes: MeshMirror, scene: SceneMirror): GLSurfaceView(context) {
    init { setEGLContextClientVersion(3); setRenderer(PreviewRenderer(meshes, scene)) }
}
private class PreviewRenderer(private val meshes: MeshMirror, private val scene: SceneMirror): GLSurfaceView.Renderer {
    private data class Gpu(val source: MeshMirror.Mesh, val buffers: IntArray)
    private val cache = HashMap<String,Gpu>()
    private var program = 0
    private val projection = FloatArray(16)
    private fun shader(type: Int, source: String): Int {
        val s = G.glCreateShader(type); G.glShaderSource(s,source); G.glCompileShader(s)
        val ok = IntArray(1); G.glGetShaderiv(s,G.GL_COMPILE_STATUS,ok,0)
        if(ok[0]==0) { G.glDeleteShader(s); return 0 }; return s
    }
    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        cache.clear(); G.glClearColor(.09f,.10f,.12f,1f); G.glEnable(G.GL_DEPTH_TEST)
        val v=shader(G.GL_VERTEX_SHADER,"#version 300 es\nlayout(location=0) in vec3 p; uniform mat4 mvp; uniform mat4 model; out vec3 world; void main(){world=(model*vec4(p,1.0)).xyz;gl_Position=mvp*vec4(p,1.0);}")
        val f=shader(G.GL_FRAGMENT_SHADER, """#version 300 es
precision highp float;
in vec3 world;
uniform vec3 base;
uniform float roughness;
uniform float metalness;
uniform vec3 eye;
out vec4 c;
const float PI=3.14159265;
vec3 safeNorm(vec3 x){return x*inversesqrt(max(dot(x,x),1e-12));}
void main(){
 vec3 n=safeNorm(cross(dFdx(world),dFdy(world))); if(!gl_FrontFacing)n=-n;
 vec3 l=normalize(vec3(0.4,0.8,0.6)), v=safeNorm(eye-world), h=safeNorm(l+v);
 float nl=max(dot(n,l),0.0), nv=max(dot(n,v),0.0), nh=max(dot(n,h),0.0), vh=max(dot(v,h),0.0);
 float r=clamp(roughness,0.08,1.0), a=r*r, a2=a*a;
 float d=nh*nh*(a2-1.0)+1.0;
 float D=a2/max(PI*d*d,1e-7);
 float k=(r+1.0)*(r+1.0)/8.0;
 float Gv=nv/max(nv*(1.0-k)+k,1e-6), Gl=nl/max(nl*(1.0-k)+k,1e-6);
 vec3 f0=mix(vec3(0.04),base,metalness), F=f0+(1.0-f0)*pow(1.0-vh,5.0);
 vec3 spec=D*Gv*Gl*F/max(4.0*nv*nl,1e-5);
 vec3 diffuse=(1.0-F)*(1.0-metalness)*base/PI;
 vec3 lit=(diffuse+spec)*nl*3.0+base*0.12;
 lit=lit/(1.0+lit);
 c=vec4(pow(max(lit,vec3(0.0)),vec3(1.0/2.2)),1.0);
}
""")
        program=0
        if(v!=0 && f!=0){ val p=G.glCreateProgram(); G.glAttachShader(p,v); G.glAttachShader(p,f); G.glLinkProgram(p); val ok=IntArray(1); G.glGetProgramiv(p,G.GL_LINK_STATUS,ok,0); if(ok[0]!=0) program=p else G.glDeleteProgram(p) }
        if(v!=0) G.glDeleteShader(v); if(f!=0) G.glDeleteShader(f)
    }
    override fun onSurfaceChanged(gl: GL10?, w:Int,h:Int){ G.glViewport(0,0,w,h); Matrix.perspectiveM(projection,0,50f,w.toFloat()/h.coerceAtLeast(1),.01f,10000f) }
    private fun upload(m: MeshMirror.Mesh): Gpu {
        val b=IntArray(2); G.glGenBuffers(2,b,0)
        val v=ByteBuffer.allocateDirect(m.vertices.size*4).order(ByteOrder.nativeOrder()).asFloatBuffer(); v.put(m.vertices).position(0)
        val i=ByteBuffer.allocateDirect(m.indices.size*4).order(ByteOrder.nativeOrder()).asIntBuffer(); i.put(m.indices).position(0)
        G.glBindBuffer(G.GL_ARRAY_BUFFER,b[0]); G.glBufferData(G.GL_ARRAY_BUFFER,m.vertices.size*4,v,G.GL_STATIC_DRAW)
        G.glBindBuffer(G.GL_ELEMENT_ARRAY_BUFFER,b[1]); G.glBufferData(G.GL_ELEMENT_ARRAY_BUFFER,m.indices.size*4,i,G.GL_STATIC_DRAW)
        return Gpu(m,b)
    }
    override fun onDrawFrame(gl: GL10?) {
        G.glClear(G.GL_COLOR_BUFFER_BIT or G.GL_DEPTH_BUFFER_BIT); if(program==0)return
        val data=try { JSONObject(scene.snapshot()) } catch(e:Exception){return}
        val all=meshes.snapshot(); val it=cache.iterator(); while(it.hasNext()){val e=it.next(); if(all[e.key] !== e.value.source){G.glDeleteBuffers(2,e.value.buffers,0);it.remove()}}
        val camera=data.getJSONArray("camera"); val view=FloatArray(16); if(!Matrix.invertM(view,0,FloatArray(16){camera.getDouble(it).toFloat()},0))return
        val vp=FloatArray(16); Matrix.multiplyMM(vp,0,projection,0,view,0)
        G.glUseProgram(program); val loc=G.glGetUniformLocation(program,"mvp"); G.glUniform3f(G.glGetUniformLocation(program,"eye"),camera.getDouble(12).toFloat(),camera.getDouble(13).toFloat(),camera.getDouble(14).toFloat()); val objects=data.getJSONArray("meshes")
        for(j in 0 until objects.length()) { val o=objects.getJSONObject(j); if(!o.getBoolean("visible")||o.getBoolean("unsupported"))continue; val id=o.getString("id"); val m=all[id]?:continue; val gpu=cache.getOrPut(id){upload(m)}; val a=o.getJSONArray("matrix"); val mvp=FloatArray(16); val model=FloatArray(16){a.getDouble(it).toFloat()}; Matrix.multiplyMM(mvp,0,vp,0,model,0); G.glUniformMatrix4fv(G.glGetUniformLocation(program,"model"),1,false,model,0); val mat=o.getJSONObject("material"); val color=mat.getJSONArray("color"); G.glUniform3f(G.glGetUniformLocation(program,"base"),color.getDouble(0).toFloat(),color.getDouble(1).toFloat(),color.getDouble(2).toFloat()); G.glUniform1f(G.glGetUniformLocation(program,"roughness"),mat.getDouble("roughness").toFloat()); G.glUniform1f(G.glGetUniformLocation(program,"metalness"),mat.getDouble("metalness").toFloat()); G.glUniformMatrix4fv(loc,1,false,mvp,0); G.glBindBuffer(G.GL_ARRAY_BUFFER,gpu.buffers[0]); G.glEnableVertexAttribArray(0); G.glVertexAttribPointer(0,3,G.GL_FLOAT,false,0,0); G.glBindBuffer(G.GL_ELEMENT_ARRAY_BUFFER,gpu.buffers[1]); G.glDrawElements(G.GL_TRIANGLES,m.indices.size,G.GL_UNSIGNED_INT,0) }
    }
}
