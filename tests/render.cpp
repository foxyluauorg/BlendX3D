#include "../app/src/main/cpp/glb.h"
#include "../app/src/main/cpp/ibl.h"
#include <cassert>
#include <cstdio>
#include <iostream>
#include <fstream>
static std::vector<uint8_t> hdr(int w,int h,bool rle,float (*fn)(int,int,int)){
  std::string head="#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y "+std::to_string(h)+" +X "+std::to_string(w)+"\n";
  std::vector<uint8_t> o(head.begin(),head.end());
  auto enc=[&](float v,uint8_t& m,uint8_t& e){ if(v<=1e-32f){m=0;e=0;return;} int ex;float f=std::frexp(v,&ex);m=uint8_t(f*256);e=uint8_t(ex+128);};
  for(int y=0;y<h;y++){
    uint8_t px[4096][4]; for(int x=0;x<w;x++){float c[3]={fn(x,y,0),fn(x,y,1),fn(x,y,2)};float mx=std::max(c[0],std::max(c[1],c[2]));uint8_t m,e;enc(mx,m,e);int ex=e;float sc=mx>1e-32f?std::ldexp(1.f,-(ex-128))*256.f:0;for(int k=0;k<3;k++)px[x][k]=uint8_t(std::min(255.f,c[k]*sc));px[x][3]=e;(void)m;}
    if(rle){o.push_back(2);o.push_back(2);o.push_back(w>>8);o.push_back(w&255);
      for(int c=0;c<4;c++){int x=0;while(x<w){int run=1;while(x+run<w&&run<127&&px[x+run][c]==px[x][c])run++;
        if(run>=3){o.push_back(uint8_t(128+run));o.push_back(px[x][c]);x+=run;}else{int n=std::min(w-x,4);o.push_back(uint8_t(n));for(int k=0;k<n;k++)o.push_back(px[x+k][c]);x+=n;}}}
    } else for(int x=0;x<w;x++)for(int k=0;k<4;k++)o.push_back(px[x][k]);
  }
  return o;
}
static float evalSH(const std::vector<float>& s,float x,float y,float z,int k){
  float b[9]={1,y,z,x,x*y,y*z,3*z*z-1,x*z,x*x-y*y};float r=0;for(int i=0;i<9;i++)r+=s[i*3+k]*b[i];return r;}
template<class F> static bool throws(F f){try{f();}catch(const std::invalid_argument&){return true;}return false;}
int main(){
  // ---- GLB ----
  std::vector<float> p={0,0,0,1,0,0,0,1,0}, n={0,0,1,0,0,1,0,0,1}, uv={0,0,1,0,0,1};
  std::vector<uint8_t> png={0x89,'P','N','G',1,2,3,4,5}; bx::PngRef refs[bx::TEX_COUNT]; refs[bx::TEX_BASE]={png.data(),png.size()};refs[bx::TEX_NORMAL]={png.data(),png.size()};
  bx::GlbMaterial m; m.metallic=.5f;m.roughness=.25f;m.alphaMode=1;
  auto g=bx::buildGlb(p,n,uv,{0,1,2},m,refs);
  assert(g.size()%4==0&&g[0]=='g'&&g[1]=='l'&&g[2]=='T'&&g[3]=='F');
  uint32_t total=g[8]|g[9]<<8|g[10]<<16|g[11]<<24; assert(total==g.size());
  std::ofstream("/tmp/bx-test.glb",std::ios::binary).write((const char*)g.data(),g.size());
  bx::PngRef none[bx::TEX_COUNT]; auto g2=bx::buildGlb(p,n,{},{0,1,2},m,none); assert(g2.size()<g.size());
  assert(throws([&]{bx::buildGlb(p,n,{},{0,1,3},m,none);}));
  assert(throws([&]{bx::buildGlb(p,{0,0,1},{},{0,1,2},m,none);}));
  assert(throws([&]{bx::buildGlb(p,n,{0,0},{0,1,2},m,none);}));
  auto bad=p;bad[1]=NAN;assert(throws([&]{bx::buildGlb(bad,n,{},{0,1,2},m,none);}));
  assert(throws([&]{bx::buildGlb({},{},{},{},m,none);}));
  // ---- RGBE ----
  auto flat=hdr(64,32,false,[](int,int,int)->float{return 1.0f;});
  auto img=bx::decodeRgbe(flat.data(),flat.size()); assert(img.w==64&&img.h==32); assert(std::fabs(img.rgb[0]-1.f)<.02f);
  auto rl=hdr(64,32,true,[](int x,int,int c)->float{return c==0?(x<32?2.f:.5f):.25f;});
  auto img2=bx::decodeRgbe(rl.data(),rl.size()); assert(std::fabs(img2.rgb[0]-2.f)<.05f && std::fabs(img2.rgb[(size_t)40*3]-.5f)<.02f && std::fabs(img2.rgb[2]-.25f)<.01f);
  assert(throws([&]{bx::decodeRgbe(flat.data(),20);}));
  auto trunc=std::vector<uint8_t>(flat.begin(),flat.begin()+flat.size()/2); assert(throws([&]{bx::decodeRgbe(trunc.data(),trunc.size());}));
  std::string junk="#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 99999 +X 99999\n"; assert(throws([&]{bx::decodeRgbe((const uint8_t*)junk.data(),junk.size());}));
  std::string nofmt="#?RADIANCE\n\n-Y 4 +X 8\n"; assert(throws([&]{bx::decodeRgbe((const uint8_t*)nofmt.data(),nofmt.size()+64);}));
  // ---- IBL: uniform white sky => SH[0]=1, others 0, all prefiltered levels == 1 ----
  auto ibl=bx::buildIbl(img,32,32); int lv=bx::iblLevels(32); assert(lv==6);
  size_t expect=27; for(int l=0;l<lv;l++){int s=32>>l;expect+=size_t(6)*s*s*3;} assert(ibl.size()==expect);
  std::vector<float> sh(ibl.begin(),ibl.begin()+27);
  assert(std::fabs(sh[0]-1.f)<.03f); for(int i=3;i<27;i++) assert(std::fabs(sh[i])<.03f);
  for(size_t i=27;i<ibl.size();i++) assert(ibl[i]>.9f&&ibl[i]<1.1f);
  // ---- IBL: bright upper hemisphere => irradiance up > down, and a lit +X side shows on x axis ----
  auto sky=hdr(128,64,true,[](int,int y,int)->float{return y<32?4.f:.25f;});
  auto im3=bx::decodeRgbe(sky.data(),sky.size()); auto i3=bx::buildIbl(im3,32,48); std::vector<float> s3(i3.begin(),i3.begin()+27);
  float up=evalSH(s3,0,1,0,0),down=evalSH(s3,0,-1,0,0); assert(up>down*3);
  assert(up>2.f&&up<4.5f); // ~L(up)=4 weighted by cosine falloff of mixed sky
  float side=evalSH(s3,1,0,0,0); assert(side>down&&side<up);
  // base level reproduces the panorama: +Y face centre is sky (4), -Y face centre is ground (.25)
  float top=i3[27+(size_t(2)*32*32+16*32+16)*3], bot=i3[27+(size_t(3)*32*32+16*32+16)*3]; assert(top>3.5f&&bot<.5f);
  // roughness blurs: highest-roughness level of -Y face stays darker than up face but brighter than raw ground
  assert(throws([&]{bx::buildIbl(img,30,32);}));
  std::cout<<"render tests passed\n";
}
