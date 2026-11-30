#include "jni.h"
#include "../app/src/main/cpp/jni.cpp"
#include <cassert>
#include <iostream>
#include <fstream>
static jarr* F(std::vector<float> v){auto*a=new jarr{4,std::vector<uint8_t>(v.size()*4)};std::memcpy(a->raw.data(),v.data(),v.size()*4);return a;}
static jarr* I(std::vector<jint> v){auto*a=new jarr{4,std::vector<uint8_t>(v.size()*4)};std::memcpy(a->raw.data(),v.data(),v.size()*4);return a;}
static jarr* B(std::vector<uint8_t> v){return new jarr{1,v};}
int main(){
 JNIEnv e;
 auto pos=F({0,0,0,1,0,0,0,1,0}),nrm=F({0,0,1,0,0,1,0,0,1}),uv=F({0,0,1,0,0,1}),idx=I({0,1,2}),mat=F({1,.5f,.2f,1,0,0,0,.8f,.3f,1,0,.5f});
 auto png=B({0x89,'P','N','G',9,9,9});
 auto glb=Java_com_blendx3d_studio_NativeGeometry_buildGlb(&e,nullptr,pos,nrm,uv,idx,mat,png,nullptr,nullptr,nullptr,nullptr);
 assert(glb&&glb->raw.size()>100&&glb->raw[0]=='g');
 std::ofstream("/tmp/bx-jni.glb",std::ios::binary).write((const char*)glb->raw.data(),glb->raw.size());
 // rejection paths must return null rather than crash
 assert(!Java_com_blendx3d_studio_NativeGeometry_buildGlb(&e,nullptr,pos,nrm,uv,I({0,1,7}),mat,nullptr,nullptr,nullptr,nullptr,nullptr));
 assert(!Java_com_blendx3d_studio_NativeGeometry_buildGlb(&e,nullptr,pos,nrm,uv,idx,F({1,2}),nullptr,nullptr,nullptr,nullptr,nullptr));
 assert(!Java_com_blendx3d_studio_NativeGeometry_buildGlb(&e,nullptr,nullptr,nrm,uv,idx,mat,nullptr,nullptr,nullptr,nullptr,nullptr));
 assert(!Java_com_blendx3d_studio_NativeGeometry_buildIbl(&e,nullptr,B({1,2,3}),32,32));
 assert(!Java_com_blendx3d_studio_NativeGeometry_buildIbl(&e,nullptr,nullptr,32,32));
 auto n=Java_com_blendx3d_studio_NativeGeometry_normals(&e,nullptr,pos,idx); assert(n&&n->raw.size()==36);
 auto ibl=Java_com_blendx3d_studio_NativeGeometry_buildDefaultIbl(&e,nullptr,32,16,F({.5f,.6f,.9f,.2f,.2f,.2f}));
 assert(ibl&&ibl->raw.size()/4==27+size_t(6)*3*(32*32+16*16+8*8+4*4+2*2+1));
 float sh0,sh1; std::memcpy(&sh0,ibl->raw.data(),4); std::memcpy(&sh1,ibl->raw.data()+4*3,4); assert(sh0>.2f&&sh0<.9f&&sh1>0.f); // sky brighter than ground => +y SH positive
 assert(!Java_com_blendx3d_studio_NativeGeometry_buildDefaultIbl(&e,nullptr,32,16,F({1,2})));
 assert(!Java_com_blendx3d_studio_NativeGeometry_buildDefaultIbl(&e,nullptr,30,16,F({.5f,.6f,.9f,.2f,.2f,.2f})));
 std::cout<<"jni glue tests passed\n";
}
