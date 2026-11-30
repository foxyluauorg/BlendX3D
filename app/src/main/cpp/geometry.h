#pragma once
#include <vector>
#include <cmath>
#include <stdexcept>
#include <cstdint>
namespace bx {
inline std::vector<float> normals(const std::vector<float>& p,const std::vector<int>& ix){
 if(p.size()%3 || ix.size()%3 || p.size()>3000000 || ix.size()>6000000) throw std::invalid_argument("mesh size");
 for(float v:p) if(!std::isfinite(v)) throw std::invalid_argument("coordinate");
 for(int i:ix) if(i<0 || size_t(i)>=p.size()/3) throw std::invalid_argument("index");
 std::vector<double> n(p.size());
 for(size_t k=0;k<ix.size();k+=3){size_t a=size_t(ix[k])*3,b=size_t(ix[k+1])*3,c=size_t(ix[k+2])*3; double u[3],v[3];for(int j=0;j<3;j++){u[j]=double(p[b+j])-p[a+j];v[j]=double(p[c+j])-p[a+j];} double q[]={u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]};for(auto t:{a,b,c})for(int j=0;j<3;j++)n[t+j]+=q[j];}
 std::vector<float> out(p.size());for(size_t i=0;i<n.size();i+=3){double l=std::hypot(n[i],n[i+1],n[i+2]);if(l>0)for(int j=0;j<3;j++)out[i+j]=float(n[i+j]/l);}return out;
}
}
