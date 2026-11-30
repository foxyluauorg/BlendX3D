#include "../app/src/main/cpp/geometry.h"
#include <cassert>
#include <iostream>
int main(){std::vector<float> p={0,0,0,1,0,0,0,1,0};auto n=bx::normals(p,{0,1,2});assert(n.size()==9);for(int i=0;i<9;i++)assert(n[i]==(i%3==2?1:0));auto r=bx::normals(p,{0,2,1});assert(r[2]==-1);auto z=bx::normals(p,{0,0,0});for(auto x:z)assert(x==0);assert(bx::normals({},{}).empty());for(auto ids: {std::vector<int>{-1,1,2},std::vector<int>{0,1,3},std::vector<int>{0}}){bool rejected=false;try{bx::normals(p,ids);}catch(const std::invalid_argument&){rejected=true;}assert(rejected);}p[0]=INFINITY;bool rejected=false;try{bx::normals(p,{0,1,2});}catch(const std::invalid_argument&){rejected=true;}assert(rejected);std::cout<<"geometry tests passed\n";}
