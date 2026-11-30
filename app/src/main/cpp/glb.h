#pragma once
// Builds a single-mesh binary glTF 2.0 (GLB) so Filament's gltfio ubershader can render
// full PBR (base color, normal, metallic-roughness, emissive, occlusion, alpha) without matc.
#include <vector>
#include <string>
#include <cstdint>
#include <cstring>
#include <cmath>
#include <stdexcept>
#include <algorithm>
namespace bx {
struct GlbMaterial {
  float baseColor[4]={0.8f,0.8f,0.8f,1.f};
  float emissive[3]={0,0,0};
  float metallic=0.f, roughness=0.6f;
  bool doubleSided=false;
  int alphaMode=0; // 0 opaque, 1 blend, 2 mask
  float alphaCutoff=0.5f;
};
struct PngRef { const uint8_t* data=nullptr; size_t size=0; };
enum TexSlot { TEX_BASE=0, TEX_NORMAL=1, TEX_METALROUGH=2, TEX_EMISSIVE=3, TEX_OCCLUSION=4, TEX_COUNT=5 };
constexpr size_t kMaxGlbVertices=200000, kMaxGlbIndices=600000, kMaxPng=16u*1024*1024;
inline std::vector<uint8_t> buildGlb(const std::vector<float>& pos,const std::vector<float>& nrm,const std::vector<float>& uv,
    const std::vector<int>& idx,const GlbMaterial& mat,const PngRef (&tex)[TEX_COUNT]){
  if(pos.empty()||pos.size()%3||idx.empty()||idx.size()%3) throw std::invalid_argument("mesh");
  size_t vc=pos.size()/3;
  if(vc>kMaxGlbVertices||idx.size()>kMaxGlbIndices) throw std::invalid_argument("mesh size");
  if(nrm.size()!=pos.size()) throw std::invalid_argument("normals");
  bool hasUv=!uv.empty(); if(hasUv&&uv.size()!=vc*2) throw std::invalid_argument("uvs");
  for(float v:pos) if(!std::isfinite(v)) throw std::invalid_argument("position");
  for(float v:nrm) if(!std::isfinite(v)) throw std::invalid_argument("normal");
  for(float v:uv) if(!std::isfinite(v)) throw std::invalid_argument("uv");
  for(int i:idx) if(i<0||size_t(i)>=vc) throw std::invalid_argument("index");
  std::vector<uint8_t> bin;
  auto pad=[&](){while(bin.size()%4)bin.push_back(0);};
  auto put=[&](const void* p,size_t n){const uint8_t* b=(const uint8_t*)p;bin.insert(bin.end(),b,b+n);};
  struct View{size_t off,len;int target;};
  std::vector<View> views;
  auto addView=[&](const void* p,size_t n,int target){pad();size_t o=bin.size();put(p,n);views.push_back({o,n,target});return int(views.size()-1);};
  float mn[3]={1e30f,1e30f,1e30f},mx[3]={-1e30f,-1e30f,-1e30f};
  for(size_t i=0;i<vc;i++)for(int j=0;j<3;j++){mn[j]=std::min(mn[j],pos[i*3+j]);mx[j]=std::max(mx[j],pos[i*3+j]);}
  int vPos=addView(pos.data(),pos.size()*4,34962), vNrm=addView(nrm.data(),nrm.size()*4,34962);
  int vUv=hasUv?addView(uv.data(),uv.size()*4,34962):-1;
  std::vector<uint32_t> ix(idx.begin(),idx.end());
  int vIdx=addView(ix.data(),ix.size()*4,34963);
  int imgView[TEX_COUNT];
  for(int t=0;t<TEX_COUNT;t++){imgView[t]=-1; if(tex[t].data&&tex[t].size){ if(tex[t].size>kMaxPng) throw std::invalid_argument("png size"); imgView[t]=addView(tex[t].data,tex[t].size,0);} }
  pad();
  auto f=[](double v){char b[40];snprintf(b,sizeof b,"%.9g",std::isfinite(v)?v:0.0);return std::string(b);};
  std::string j="{\"asset\":{\"version\":\"2.0\",\"generator\":\"BlendX3D\"},\"scene\":0,\"scenes\":[{\"nodes\":[0]}],\"nodes\":[{\"mesh\":0,\"name\":\"bx\"}],";
  j+="\"buffers\":[{\"byteLength\":"+std::to_string(bin.size())+"}],\"bufferViews\":[";
  for(size_t i=0;i<views.size();i++){ if(i)j+=","; j+="{\"buffer\":0,\"byteOffset\":"+std::to_string(views[i].off)+",\"byteLength\":"+std::to_string(views[i].len); if(views[i].target) j+=",\"target\":"+std::to_string(views[i].target); j+="}"; }
  j+="],\"accessors\":[";
  j+="{\"bufferView\":"+std::to_string(vPos)+",\"componentType\":5126,\"count\":"+std::to_string(vc)+",\"type\":\"VEC3\",\"min\":["+f(mn[0])+","+f(mn[1])+","+f(mn[2])+"],\"max\":["+f(mx[0])+","+f(mx[1])+","+f(mx[2])+"]},";
  j+="{\"bufferView\":"+std::to_string(vNrm)+",\"componentType\":5126,\"count\":"+std::to_string(vc)+",\"type\":\"VEC3\"},";
  j+="{\"bufferView\":"+std::to_string(vIdx)+",\"componentType\":5125,\"count\":"+std::to_string(ix.size())+",\"type\":\"SCALAR\"}";
  if(hasUv) j+=",{\"bufferView\":"+std::to_string(vUv)+",\"componentType\":5126,\"count\":"+std::to_string(vc)+",\"type\":\"VEC2\"}";
  j+="],\"meshes\":[{\"primitives\":[{\"attributes\":{\"POSITION\":0,\"NORMAL\":1";
  if(hasUv) j+=",\"TEXCOORD_0\":3";
  j+="},\"indices\":2,\"material\":0}]}],";
  // textures: one image + one texture per used slot
  std::string images,textures; int tcount=0; int texIndex[TEX_COUNT];
  for(int t=0;t<TEX_COUNT;t++){texIndex[t]=-1; if(imgView[t]<0||!hasUv)continue; if(tcount){images+=",";textures+=",";}
    images+="{\"bufferView\":"+std::to_string(imgView[t])+",\"mimeType\":\"image/png\"}";
    textures+="{\"source\":"+std::to_string(tcount)+",\"sampler\":0}"; texIndex[t]=tcount++; }
  auto ti=[&](int t){return "{\"index\":"+std::to_string(texIndex[t])+"}";};
  j+="\"materials\":[{\"pbrMetallicRoughness\":{\"baseColorFactor\":["+f(mat.baseColor[0])+","+f(mat.baseColor[1])+","+f(mat.baseColor[2])+","+f(mat.baseColor[3])+"],\"metallicFactor\":"+f(mat.metallic)+",\"roughnessFactor\":"+f(mat.roughness);
  if(texIndex[TEX_BASE]>=0) j+=",\"baseColorTexture\":"+ti(TEX_BASE);
  if(texIndex[TEX_METALROUGH]>=0) j+=",\"metallicRoughnessTexture\":"+ti(TEX_METALROUGH);
  j+="},\"emissiveFactor\":["+f(mat.emissive[0])+","+f(mat.emissive[1])+","+f(mat.emissive[2])+"]";
  if(texIndex[TEX_NORMAL]>=0) j+=",\"normalTexture\":"+ti(TEX_NORMAL);
  if(texIndex[TEX_EMISSIVE]>=0) j+=",\"emissiveTexture\":"+ti(TEX_EMISSIVE);
  if(texIndex[TEX_OCCLUSION]>=0) j+=",\"occlusionTexture\":"+ti(TEX_OCCLUSION);
  j+=std::string(",\"alphaMode\":\"")+(mat.alphaMode==1?"BLEND":mat.alphaMode==2?"MASK":"OPAQUE")+"\"";
  if(mat.alphaMode==2) j+=",\"alphaCutoff\":"+f(mat.alphaCutoff);
  j+=std::string(",\"doubleSided\":")+(mat.doubleSided?"true":"false")+"}]";
  if(tcount) j+=",\"images\":["+images+"],\"textures\":["+textures+"],\"samplers\":[{\"magFilter\":9729,\"minFilter\":9987,\"wrapS\":10497,\"wrapT\":10497}]";
  j+="}";
  while(j.size()%4) j+=' ';
  uint32_t total=12+8+uint32_t(j.size())+8+uint32_t(bin.size());
  std::vector<uint8_t> out; out.reserve(total);
  auto u32=[&](uint32_t v){for(int k=0;k<4;k++)out.push_back(uint8_t(v>>(8*k)));};
  u32(0x46546C67);u32(2);u32(total);
  u32(uint32_t(j.size()));u32(0x4E4F534A);out.insert(out.end(),j.begin(),j.end());
  u32(uint32_t(bin.size()));u32(0x004E4942);out.insert(out.end(),bin.begin(),bin.end());
  return out;
}
}
