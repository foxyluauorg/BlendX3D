#pragma once
// HDRI environment processing for Filament IndirectLight: Radiance RGBE decode, equirect->cubemap,
// 9-coefficient irradiance SH (pre-scaled for Filament), and GGX-prefiltered reflection mip chain.
#include <vector>
#include <cstdint>
#include <cmath>
#include <cstring>
#include <string>
#include <stdexcept>
#include <algorithm>
namespace bx {
constexpr size_t kMaxHdrBytes=64u*1024*1024, kMaxHdrPixels=4096u*2048u;
struct Rgbe{int w=0,h=0;std::vector<float> rgb;};
inline Rgbe decodeRgbe(const uint8_t* d,size_t n){
  if(!d||n<16||n>kMaxHdrBytes) throw std::invalid_argument("hdr size");
  size_t p=0; auto line=[&](){std::string s;while(p<n&&d[p]!='\n'){s+=char(d[p++]);if(s.size()>512)throw std::invalid_argument("hdr header");}if(p>=n)throw std::invalid_argument("hdr header");p++;return s;};
  std::string l=line(); if(l.rfind("#?",0)!=0) throw std::invalid_argument("not radiance");
  bool fmt=false; for(int i=0;i<64;i++){l=line(); if(l.empty())break; if(l.find("FORMAT=32-bit_rle_rgbe")==0)fmt=true;}
  if(!fmt) throw std::invalid_argument("format");
  l=line(); char a,b; int h,w;
  if(sscanf(l.c_str(),"%cY %d %cX %d",&a,&h,&b,&w)!=4||a!='-'||b!='+') throw std::invalid_argument("orientation");
  if(w<8||h<4||size_t(w)*size_t(h)>kMaxHdrPixels) throw std::invalid_argument("hdr dimensions");
  Rgbe r; r.w=w;r.h=h;r.rgb.resize(size_t(w)*h*3);
  std::vector<uint8_t> scan(size_t(w)*4);
  for(int y=0;y<h;y++){
    if(p+4>n) throw std::invalid_argument("truncated");
    if(w>=8&&w<32768&&d[p]==2&&d[p+1]==2&&!(d[p+2]&0x80)){
      if(((d[p+2]<<8)|d[p+3])!=w) throw std::invalid_argument("scanline width"); p+=4;
      for(int c=0;c<4;c++){int x=0;while(x<w){ if(p>=n) throw std::invalid_argument("truncated"); int cnt=d[p++];
        if(cnt>128){cnt-=128; if(cnt==0||x+cnt>w||p>=n) throw std::invalid_argument("rle"); uint8_t v=d[p++]; for(int k=0;k<cnt;k++)scan[size_t(x++)*4+c]=v;}
        else{ if(cnt==0||x+cnt>w||p+cnt>n) throw std::invalid_argument("rle"); for(int k=0;k<cnt;k++)scan[size_t(x++)*4+c]=d[p++]; }}}
    } else { if(p+size_t(w)*4>n) throw std::invalid_argument("truncated"); std::memcpy(scan.data(),d+p,size_t(w)*4); p+=size_t(w)*4; }
    for(int x=0;x<w;x++){const uint8_t* q=&scan[size_t(x)*4]; float* o=&r.rgb[(size_t(y)*w+x)*3];
      if(q[3]==0){o[0]=o[1]=o[2]=0;} else {float s=std::ldexp(1.0f,int(q[3])-136);o[0]=q[0]*s;o[1]=q[1]*s;o[2]=q[2]*s;}}
  }
  return r;
}
// GL cubemap face convention. u,v in [-1,1], v grows downward in image rows.
inline void cubeDir(int f,float sc,float tc,float out[3]){
  float x,y,z;
  switch(f){case 0:x=1;y=-tc;z=-sc;break;case 1:x=-1;y=-tc;z=sc;break;case 2:x=sc;y=1;z=tc;break;
            case 3:x=sc;y=-1;z=-tc;break;case 4:x=sc;y=-tc;z=1;break;default:x=-sc;y=-tc;z=-1;}
  float l=1.f/std::sqrt(x*x+y*y+z*z);out[0]=x*l;out[1]=y*l;out[2]=z*l;
}
struct Cube{int size=0;std::vector<float> d; // 6 faces * size*size * 3
  float* px(int f,int x,int y){return &d[((size_t(f)*size+y)*size+x)*3];}
  const float* px(int f,int x,int y)const{return &d[((size_t(f)*size+y)*size+x)*3];}};
inline void sampleEquirect(const Rgbe& e,const float dir[3],float o[3]){
  const float PI=3.14159265358979f;
  float u=std::atan2(dir[0],-dir[2])/(2*PI)+0.5f, v=std::acos(std::max(-1.f,std::min(1.f,dir[1])))/PI;
  float fx=u*e.w-0.5f, fy=v*e.h-0.5f; int x0=int(std::floor(fx)),y0=int(std::floor(fy)); float tx=fx-x0,ty=fy-y0;
  for(int c=0;c<3;c++)o[c]=0;
  for(int j=0;j<2;j++)for(int i=0;i<2;i++){int xx=((x0+i)%e.w+e.w)%e.w,yy=std::max(0,std::min(e.h-1,y0+j));float w=(i?tx:1-tx)*(j?ty:1-ty);
    for(int c=0;c<3;c++)o[c]+=w*e.rgb[(size_t(yy)*e.w+xx)*3+c];}
}
inline Cube equirectToCube(const Rgbe& e,int size){
  Cube c;c.size=size;c.d.resize(size_t(6)*size*size*3);
  for(int f=0;f<6;f++)for(int y=0;y<size;y++)for(int x=0;x<size;x++){
    float dir[3];cubeDir(f,2.f*(x+.5f)/size-1,2.f*(y+.5f)/size-1,dir);
    // average 2x2 sub-samples to reduce aliasing when downsampling large panoramas
    float acc[3]={0,0,0};for(int sy=0;sy<2;sy++)for(int sx=0;sx<2;sx++){float d2[3];cubeDir(f,2.f*(x+.25f+.5f*sx)/size-1,2.f*(y+.25f+.5f*sy)/size-1,d2);float s[3];sampleEquirect(e,d2,s);for(int k=0;k<3;k++)acc[k]+=s[k]*.25f;}
    float* o=c.px(f,x,y);for(int k=0;k<3;k++)o[k]=acc[k];(void)dir;}
  return c;
}
inline Cube downsample(const Cube& s){
  Cube c;c.size=std::max(1,s.size/2);c.d.resize(size_t(6)*c.size*c.size*3);
  for(int f=0;f<6;f++)for(int y=0;y<c.size;y++)for(int x=0;x<c.size;x++){float* o=c.px(f,x,y);for(int k=0;k<3;k++){float a=0;
    for(int j=0;j<2;j++)for(int i=0;i<2;i++)a+=s.px(f,std::min(s.size-1,2*x+i),std::min(s.size-1,2*y+j))[k];o[k]=a*.25f;}}
  return c;
}
inline void cubeLookup(const Cube& c,const float d[3],float o[3]){
  float ax=std::fabs(d[0]),ay=std::fabs(d[1]),az=std::fabs(d[2]);int f;float sc,tc,ma;
  if(ax>=ay&&ax>=az){ma=ax;if(d[0]>0){f=0;sc=-d[2];tc=-d[1];}else{f=1;sc=d[2];tc=-d[1];}}
  else if(ay>=az){ma=ay;if(d[1]>0){f=2;sc=d[0];tc=d[2];}else{f=3;sc=d[0];tc=-d[2];}}
  else{ma=az;if(d[2]>0){f=4;sc=d[0];tc=-d[1];}else{f=5;sc=-d[0];tc=-d[1];}}
  int x=std::max(0,std::min(c.size-1,int((sc/ma+1)*.5f*c.size))),y=std::max(0,std::min(c.size-1,int((tc/ma+1)*.5f*c.size)));
  const float* p=c.px(f,x,y);o[0]=p[0];o[1]=p[1];o[2]=p[2];
}
// Irradiance SH, ordered as Filament's shader basis: 1, y, z, x, xy, yz, 3z^2-1, xz, x^2-y^2.
// Output includes SH normalisation constants, cosine-lobe convolution and the 1/pi Lambertian factor.
inline std::vector<float> irradianceSH(const Cube& c){
  const double PI=3.14159265358979323846;
  double L[9][3]={};
  for(int f=0;f<6;f++)for(int y=0;y<c.size;y++)for(int x=0;x<c.size;x++){
    float sc=2.f*(x+.5f)/c.size-1,tc=2.f*(y+.5f)/c.size-1;float d[3];cubeDir(f,sc,tc,d);
    double r2=double(sc)*sc+double(tc)*tc+1.0; double dA=4.0/(double(c.size)*c.size)/std::pow(r2,1.5);
    double X=d[0],Y=d[1],Z=d[2];
    double b[9]={0.282095,0.488603*Y,0.488603*Z,0.488603*X,1.092548*X*Y,1.092548*Y*Z,0.315392*(3*Z*Z-1),1.092548*X*Z,0.546274*(X*X-Y*Y)};
    const float* p=c.px(f,x,y);
    for(int i=0;i<9;i++)for(int k=0;k<3;k++)L[i][k]+=double(p[k])*b[i]*dA;
  }
  const double A[9]={PI,2*PI/3,2*PI/3,2*PI/3,PI/4,PI/4,PI/4,PI/4,PI/4};
  // shader polynomial basis lacks the normalisation constants; fold them in once more
  const double K[9]={0.282095,0.488603,0.488603,0.488603,1.092548,1.092548,0.315392,1.092548,0.546274};
  std::vector<float> sh(27);
  for(int i=0;i<9;i++)for(int k=0;k<3;k++)sh[i*3+k]=float(L[i][k]*A[i]*K[i]/PI);
  return sh;
}
inline float radicalInverse(uint32_t b){b=(b<<16)|(b>>16);b=((b&0x55555555)<<1)|((b&0xAAAAAAAA)>>1);b=((b&0x33333333)<<2)|((b&0xCCCCCCCC)>>2);b=((b&0x0F0F0F0F)<<4)|((b&0xF0F0F0F0)>>4);b=((b&0x00FF00FF)<<8)|((b&0xFF00FF00)>>8);return float(b)*2.3283064365386963e-10f;}
// Output layout: [sh 27 floats][level0 faces..][level1 faces..]... each face size*size*3 floats.
inline std::vector<float> buildIbl(const Rgbe& e,int baseSize,int samples){
  if(baseSize<8||baseSize>512||(baseSize&(baseSize-1))) throw std::invalid_argument("cube size");
  const float PI=3.14159265358979f;
  Cube base=equirectToCube(e,baseSize);
  // clamp fireflies from the sun so prefiltering stays stable at low sample counts
  for(float& v:base.d) v=std::min(v,65000.f);
  std::vector<Cube> src{base}; while(src.back().size>1) src.push_back(downsample(src.back()));
  Cube sh8=src.size()>3?src[src.size()-4]:src.back(); // ~8px cube for SH projection
  std::vector<float> out=irradianceSH(sh8);
  int levels=0;for(int s=baseSize;s>=1;s>>=1)levels++;
  for(int lv=0;lv<levels;lv++){
    int size=baseSize>>lv; float rough=levels>1?float(lv)/(levels-1):0.f; float a=rough*rough;
    Cube dst;dst.size=size;dst.d.resize(size_t(6)*size*size*3);
    for(int f=0;f<6;f++)for(int y=0;y<size;y++)for(int x=0;x<size;x++){
      float N[3];cubeDir(f,2.f*(x+.5f)/size-1,2.f*(y+.5f)/size-1,N);float* o=dst.px(f,x,y);
      if(lv==0){const float* p=base.px(f,x,y);o[0]=p[0];o[1]=p[1];o[2]=p[2];continue;}
      float up[3]={std::fabs(N[1])<.999f?0.f:1.f,std::fabs(N[1])<.999f?1.f:0.f,0.f};
      float T[3]={up[1]*N[2]-up[2]*N[1],up[2]*N[0]-up[0]*N[2],up[0]*N[1]-up[1]*N[0]};float tl=1.f/std::sqrt(T[0]*T[0]+T[1]*T[1]+T[2]*T[2]);for(int k=0;k<3;k++)T[k]*=tl;
      float B[3]={N[1]*T[2]-N[2]*T[1],N[2]*T[0]-N[0]*T[2],N[0]*T[1]-N[1]*T[0]};
      double acc[3]={0,0,0};double wsum=0;
      for(int s=0;s<samples;s++){
        float u1=(s+.5f)/samples,u2=radicalInverse(uint32_t(s));
        float cosT=std::sqrt((1-u1)/(1+(a*a-1)*u1)),sinT=std::sqrt(std::max(0.f,1-cosT*cosT)),phi=2*PI*u2;
        float H[3];for(int k=0;k<3;k++)H[k]=T[k]*sinT*std::cos(phi)+B[k]*sinT*std::sin(phi)+N[k]*cosT;
        float VH=N[0]*H[0]+N[1]*H[1]+N[2]*H[2];
        float Ld[3];for(int k=0;k<3;k++)Ld[k]=2*VH*H[k]-N[k];
        float NL=N[0]*Ld[0]+N[1]*Ld[1]+N[2]*Ld[2]; if(NL<=0)continue;
        // filtered importance sampling: pick source mip from sample solid angle
        float dd=cosT*cosT*(a*a-1)+1;float D=a*a/(PI*dd*dd);float pdf=D*.25f+1e-6f;
        float saSample=1.f/(samples*pdf+1e-6f),saTexel=4.f*PI/(6.f*baseSize*baseSize);
        int mip=std::max(0,std::min(int(src.size())-1,int(std::floor(.5f*std::log2(saSample/saTexel)+1.f))));
        float c3[3];cubeLookup(src[mip],Ld,c3);for(int k=0;k<3;k++)acc[k]+=double(c3[k])*NL;wsum+=NL;
      }
      for(int k=0;k<3;k++)o[k]=wsum>0?float(acc[k]/wsum):0.f;
    }
    out.insert(out.end(),dst.d.begin(),dst.d.end());
  }
  return out;
}
// Procedural gradient environment (sky/horizon/ground) so metals get reflections without an HDRI file.
inline Rgbe gradientSky(const float sky[3],const float ground[3]){
  Rgbe r;r.w=128;r.h=64;r.rgb.resize(size_t(r.w)*r.h*3);
  for(int y=0;y<r.h;y++){float up=std::cos((y+.5f)/r.h*3.14159265f);
    for(int x=0;x<r.w;x++)for(int k=0;k<3;k++){float hz=.5f*(sky[k]+ground[k]);
      float t=std::sqrt(std::fabs(up));float v=up>=0?hz+(sky[k]-hz)*t:hz+(ground[k]-hz)*t;r.rgb[(size_t(y)*r.w+x)*3+k]=std::max(0.f,v);}}
  return r;
}
inline int iblLevels(int baseSize){int l=0;for(int s=baseSize;s>=1;s>>=1)l++;return l;}
}
