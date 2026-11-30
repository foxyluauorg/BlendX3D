#include <jni.h>
#include "geometry.h"
#include "glb.h"
#include "ibl.h"
extern "C" JNIEXPORT jfloatArray JNICALL Java_com_blendx3d_studio_NativeGeometry_normals(JNIEnv* e,jobject,jfloatArray p,jintArray ix){
 if(!p||!ix)return nullptr;
 auto a=e->GetArrayLength(p),b=e->GetArrayLength(ix);if(a>3000000||b>6000000)return nullptr;
 try{std::vector<float> v(a);std::vector<jint> ids(b);e->GetFloatArrayRegion(p,0,a,v.data());e->GetIntArrayRegion(ix,0,b,ids.data());if(e->ExceptionCheck())return nullptr;auto n=bx::normals(v,std::vector<int>(ids.begin(),ids.end()));auto r=e->NewFloatArray(a);if(r)e->SetFloatArrayRegion(r,0,a,n.data());return r;}catch(...){return nullptr;}
}
static bool readFloats(JNIEnv* e,jfloatArray a,std::vector<float>& out,jsize cap){
 if(!a)return true; jsize n=e->GetArrayLength(a); if(n<0||n>cap)return false; out.resize(n); e->GetFloatArrayRegion(a,0,n,out.data()); return !e->ExceptionCheck();
}
static bool readBytes(JNIEnv* e,jbyteArray a,std::vector<uint8_t>& out,jsize cap){
 if(!a)return true; jsize n=e->GetArrayLength(a); if(n<0||n>cap)return false; out.resize(n); e->GetByteArrayRegion(a,0,n,reinterpret_cast<jbyte*>(out.data())); return !e->ExceptionCheck();
}
// material layout: [r,g,b,a, er,eg,eb, metallic, roughness, doubleSided, alphaMode, alphaCutoff]
extern "C" JNIEXPORT jbyteArray JNICALL Java_com_blendx3d_studio_NativeGeometry_buildGlb(JNIEnv* e,jobject,jfloatArray pos,jfloatArray nrm,jfloatArray uv,jintArray idx,jfloatArray mat,jbyteArray t0,jbyteArray t1,jbyteArray t2,jbyteArray t3,jbyteArray t4){
 if(!pos||!nrm||!idx||!mat||e->GetArrayLength(mat)<12)return nullptr;
 try{
  std::vector<float> p,n,u,m; std::vector<uint8_t> tb[5];
  if(!readFloats(e,pos,p,600000)||!readFloats(e,nrm,n,600000)||!readFloats(e,uv,u,400000)||!readFloats(e,mat,m,64))return nullptr;
  jsize ni=e->GetArrayLength(idx); if(ni<0||ni>int(bx::kMaxGlbIndices))return nullptr;
  std::vector<jint> ids(ni); e->GetIntArrayRegion(idx,0,ni,ids.data()); if(e->ExceptionCheck())return nullptr;
  jbyteArray ta[5]={t0,t1,t2,t3,t4}; for(int i=0;i<5;i++) if(!readBytes(e,ta[i],tb[i],jsize(bx::kMaxPng)))return nullptr;
  bx::GlbMaterial gm; for(int i=0;i<4;i++)gm.baseColor[i]=m[i]; for(int i=0;i<3;i++)gm.emissive[i]=m[4+i];
  gm.metallic=m[7];gm.roughness=m[8];gm.doubleSided=m[9]>.5f;gm.alphaMode=int(m[10]);gm.alphaCutoff=m[11];
  bx::PngRef refs[bx::TEX_COUNT]; for(int i=0;i<5;i++) if(!tb[i].empty()) refs[i]={tb[i].data(),tb[i].size()};
  auto glb=bx::buildGlb(p,n,u,std::vector<int>(ids.begin(),ids.end()),gm,refs);
  jbyteArray r=e->NewByteArray(jsize(glb.size())); if(r)e->SetByteArrayRegion(r,0,jsize(glb.size()),reinterpret_cast<const jbyte*>(glb.data())); return r;
 }catch(...){return nullptr;}
}
// returns [sh(27)] + prefiltered cubemap levels (see ibl.h), or null on any validation failure
extern "C" JNIEXPORT jfloatArray JNICALL Java_com_blendx3d_studio_NativeGeometry_buildIbl(JNIEnv* e,jobject,jbyteArray hdr,jint baseSize,jint samples){
 if(!hdr||samples<8||samples>512)return nullptr;
 try{
  std::vector<uint8_t> b; if(!readBytes(e,hdr,b,jsize(bx::kMaxHdrBytes)))return nullptr;
  auto img=bx::decodeRgbe(b.data(),b.size()); b.clear(); b.shrink_to_fit();
  auto out=bx::buildIbl(img,baseSize,samples);
  jfloatArray r=e->NewFloatArray(jsize(out.size())); if(r)e->SetFloatArrayRegion(r,0,jsize(out.size()),out.data()); return r;
 }catch(...){return nullptr;}
}
// colors = [skyR,skyG,skyB, groundR,groundG,groundB]; same output layout as buildIbl
extern "C" JNIEXPORT jfloatArray JNICALL Java_com_blendx3d_studio_NativeGeometry_buildDefaultIbl(JNIEnv* e,jobject,jint baseSize,jint samples,jfloatArray colors){
 if(!colors||samples<8||samples>512||e->GetArrayLength(colors)<6)return nullptr;
 try{
  std::vector<float> c; if(!readFloats(e,colors,c,16))return nullptr; for(float v:c) if(!std::isfinite(v)||v<0||v>1000)return nullptr;
  auto img=bx::gradientSky(&c[0],&c[3]); auto out=bx::buildIbl(img,baseSize,samples);
  jfloatArray r=e->NewFloatArray(jsize(out.size())); if(r)e->SetFloatArrayRegion(r,0,jsize(out.size()),out.data()); return r;
 }catch(...){return nullptr;}
}
