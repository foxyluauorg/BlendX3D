
/* Edit Mode removed. Only geometry restore stays so older saved projects still load their shaped meshes. */
(function(){
const GEO=new Map();let GV=0;
const V3=(x,y,z)=>new THREE.Vector3(x,y,z);
function geom(V,T){const n=T.length,p=new Float32Array(n*9),u=new Float32Array(n*6);
  T.forEach((t,i)=>{const a=V[t[0]],b=V[t[1]],c=V[t[2]],nr=b.clone().sub(a).cross(c.clone().sub(a)),ax=Math.abs(nr.x),ay=Math.abs(nr.y),az=Math.abs(nr.z);
    t.forEach((vi,k)=>{const v=V[vi];p[i*9+k*3]=v.x;p[i*9+k*3+1]=v.y;p[i*9+k*3+2]=v.z;
      u[i*6+k*2]=ax>=ay&&ax>=az?v.z:v.x;u[i*6+k*2+1]=ay>=ax&&ay>=az?v.z:v.y})});
  const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.BufferAttribute(p,3));g.setAttribute("uv",new THREE.BufferAttribute(u,2));
  g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();return g}
function apply(o,g){const num=typeof g==="number",geo=num?GEO.get(g):g;if(!geo)return;const id=num?g:++GV;GEO.set(id,geo);
  const V=[],T=[],p=geo.p,t=geo.t;for(let i=0;i<p.length;i+=3)V.push(V3(p[i],p[i+1],p[i+2]));for(let i=0;i<t.length;i+=3)T.push([t[i],t[i+1],t[i+2]]);
  const old=o.geometry;o.geometry=geom(V,T);if(old)old.dispose();o.userData.geo=geo;o.userData.gv=id}
window.BXG={apply,on:()=>false,exit:()=>{},del:()=>{},toggle:()=>{}};
})();
