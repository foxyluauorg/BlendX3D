
/* ===== GLB Pro export: hierarchy, PBR materials + embedded textures, skins (rig + weights), animations (object keys + rig actions) ===== */
(function(){
const V=THREE.Vector3;
function img2png(im){const c=document.createElement("canvas");c.width=im.naturalWidth||im.width;c.height=im.naturalHeight||im.height;c.getContext("2d").drawImage(im,0,0);const s=atob(c.toDataURL("image/png").split(",")[1]),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
function exportGLB(){
 const list=objs.filter(o=>o.isMesh&&o.visible&&o.userData.render!==false&&o.geometry&&o.geometry.attributes.position);if(!list.length)return toast("Nothing to export (no visible meshes)");
 const fps=(window.ANI&&ANI.fps)||24,bv=[],ac=[],chunks=[];let off=0;
 const add=(a,t)=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength),pad=(4-u.length%4)%4;bv.push({buffer:0,byteOffset:off,byteLength:u.length,...(t?{target:t}:{})});chunks.push(u);if(pad)chunks.push(new Uint8Array(pad));off+=u.length+pad;return bv.length-1};
 const acc=(a,ct,type,t,mm)=>{const n={VEC3:3,VEC2:2,VEC4:4,SCALAR:1,MAT4:16}[type];const o={bufferView:add(a,t),componentType:ct,count:a.length/n,type};if(mm){o.min=mm[0];o.max=mm[1]}ac.push(o);return ac.length-1};
 const nodes=[],meshes=[],mats=[],texs=[],imgs=[],skins=[],anims=[],nodeOf=new Map(),imgIdx=new Map(),matIdx=new Map(),rigInfo=[];
 const tex=t=>{if(!t||!t.image)return undefined;let i=imgIdx.get(t.image);if(i===undefined){try{const u=img2png(t.image);i=imgs.length;imgs.push({bufferView:add(u),mimeType:"image/png"});imgIdx.set(t.image,i);texs.push({source:i,sampler:0})}catch(e){return undefined}}return{index:i}};
 const mat=m=>{let i=matIdx.get(m);if(i!==undefined)return i;const p={baseColorFactor:[m.color.r,m.color.g,m.color.b,m.transparent?m.opacity:1],metallicFactor:m.metalness,roughnessFactor:m.roughness},b=tex(m.map),M={name:m.name||"Material",pbrMetallicRoughness:p};if(b)p.baseColorTexture=b;const n=tex(m.normalMap);if(n){n.scale=m.normalScale?m.normalScale.x:1;M.normalTexture=n}
  const e=tex(m.emissiveMap);if(e)M.emissiveTexture=e;if(m.emissive&&m.emissive.getHex()){M.emissiveFactor=[m.emissive.r*m.emissiveIntensity,m.emissive.g*m.emissiveIntensity,m.emissive.b*m.emissiveIntensity].map(v=>Math.min(1,v))}
  if(m.transparent&&m.opacity<1||m.alphaMap)M.alphaMode="BLEND";if(m.side===THREE.DoubleSide)M.doubleSided=true;mats.push(M);matIdx.set(m,mats.length-1);return mats.length-1};
 const trs=(o,n)=>{n.translation=o.position.toArray();const q=o.quaternion;n.rotation=[q.x,q.y,q.z,q.w];n.scale=o.scale.toArray();return n};
 list.forEach(o=>{const R=o.userData.R,skinned=R&&R.B.length&&R.W&&R.W.length&&window.BXStudio;let pos,nor,uv,J,W;const g=o.geometry;
  if(skinned){const qs=R.B.map(b=>b.q.clone());R.B.forEach(b=>b.q.identity());BXStudio.pose(o);pos=Float32Array.from(g.attributes.position.array);nor=g.attributes.normal?Float32Array.from(g.attributes.normal.array):null;uv=g.attributes.uv?Float32Array.from(g.attributes.uv.array):null;R.B.forEach((b,i)=>b.q.copy(qs[i]));BXStudio.pose(o);
   const key=new Map,k3=(x,y,z)=>Math.round(x*1e3)+","+Math.round(y*1e3)+","+Math.round(z*1e3);R.rest.forEach((r,i)=>key.set(k3(r.x,r.y,r.z),i));const n=pos.length/3;J=new Uint16Array(n*4);W=new Float32Array(n*4);
   for(let i=0;i<n;i++){const vi=key.get(k3(pos[i*3],pos[i*3+1],pos[i*3+2])),w=vi!==undefined?R.W[vi]:null,ks=w?Object.keys(w).slice(0,4):[];if(!ks.length){W[i*4]=1;continue}let s=0;ks.forEach(k=>s+=w[k]);ks.forEach((k,j)=>{J[i*4+j]=+k;W[i*4+j]=w[k]/s})}}
  else{pos=Float32Array.from(g.attributes.position.array);nor=g.attributes.normal?Float32Array.from(g.attributes.normal.array):null;uv=g.attributes.uv?Float32Array.from(g.attributes.uv.array):null}
  if(!nor){const t=new THREE.BufferGeometry();t.setAttribute("position",new THREE.BufferAttribute(pos,3));if(g.index)t.setIndex(g.index);t.computeVertexNormals();nor=Float32Array.from(t.attributes.normal.array)}
  const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let k=0;k<pos.length;k++){const a=k%3;mn[a]=Math.min(mn[a],pos[k]);mx[a]=Math.max(mx[a],pos[k])}
  const at={POSITION:acc(pos,5126,"VEC3",34962,[mn,mx]),NORMAL:acc(nor,5126,"VEC3",34962)};if(uv)at.TEXCOORD_0=acc(uv,5126,"VEC2",34962);if(skinned){at.JOINTS_0=acc(J,5123,"VEC4",34962);at.WEIGHTS_0=acc(W,5126,"VEC4",34962)}
  const pr={attributes:at,material:mat(o.material)};if(g.index){const ix=Uint32Array.from(g.index.array);pr.indices=acc(ix,5125,"SCALAR",34963)}
  meshes.push({name:o.name,primitives:[pr]});const mi=meshes.length-1;
  const holder=trs(o,{name:o.name});nodes.push(holder);nodeOf.set(o,nodes.length-1);const hi=nodes.length-1;
  if(skinned){const bn=[],B=R.B;B.forEach((b,i)=>{const pn=b.p>=0?B[b.p].h:null,t=pn?b.h.clone().sub(pn):b.h.clone();nodes.push({name:b.n,translation:t.toArray(),rotation:[0,0,0,1]});bn[i]=nodes.length-1});
   const roots=[];B.forEach((b,i)=>{if(b.p>=0){(nodes[bn[b.p]].children=nodes[bn[b.p]].children||[]).push(bn[i])}else roots.push(bn[i])});
   const ibm=new Float32Array(B.length*16);B.forEach((b,i)=>ibm.set([1,0,0,0,0,1,0,0,0,0,1,0,-b.h.x,-b.h.y,-b.h.z,1],i*16));skins.push({name:o.name+"_rig",joints:bn,inverseBindMatrices:acc(ibm,5126,"MAT4"),skeleton:roots[0]});
   nodes.push({name:o.name+"_mesh",mesh:mi,skin:skins.length-1});holder.children=[nodes.length-1,...roots];rigInfo.push({o,bn})}
  else holder.mesh=mi});
 list.forEach(o=>{const n=nodes[nodeOf.get(o)];if(o.parent&&nodeOf.has(o.parent)){const p=nodes[nodeOf.get(o.parent)];(p.children=p.children||[]).push(nodeOf.get(o))}});
 const roots=list.filter(o=>!(o.parent&&nodeOf.has(o.parent))).map(o=>nodeOf.get(o)),Q=new THREE.Quaternion,Eu=new THREE.Euler;
 const chan=(ch,sm,node,path,times,vals)=>{const ti=acc(Float32Array.from(times),5126,"SCALAR",null,[[Math.min(...times)],[Math.max(...times)]]);ch.push({sampler:sm.length,target:{node,path}});sm.push({input:ti,output:acc(Float32Array.from(vals),5126,path==="rotation"?"VEC4":"VEC3"),interpolation:"LINEAR"})};
 const A=window.ANIM||{},oa={channels:[],samplers:[],name:"Object Animation"};
 list.forEach(o=>{const k=A[o.name];if(!k)return;const fr=Object.keys(k).map(Number).sort((a,b)=>a-b);if(!fr.length)return;const t=fr.map(f=>(f-1)/fps),node=nodeOf.get(o);
  chan(oa.channels,oa.samplers,node,"translation",t,fr.flatMap(f=>k[f].slice(0,3)));chan(oa.channels,oa.samplers,node,"rotation",t,fr.flatMap(f=>{Eu.set(k[f][3],k[f][4],k[f][5],"XYZ");Q.setFromEuler(Eu);return[Q.x,Q.y,Q.z,Q.w]}));chan(oa.channels,oa.samplers,node,"scale",t,fr.flatMap(f=>k[f].slice(6,9)))});
 if(oa.channels.length)anims.push(oa);
 rigInfo.forEach(({o,bn})=>{let acts=o.userData.actions?Object.assign({},o.userData.actions):{};if(window.BXStudio&&BXStudio.keys.size&&o===selObj){const cur=o.userData.actionName||"Keys";acts[cur]=[...BXStudio.keys].sort((a,b)=>a[0]-b[0]).map(([f,q])=>[f,q.map(x=>x.toArray())])}
  Object.keys(acts).forEach(name=>{const ks=acts[name];if(!ks||!ks.length)return;const a={channels:[],samplers:[],name:o.name+"_"+name},t=ks.map(x=>(x[0]-1)/fps);bn.forEach((node,i)=>chan(a.channels,a.samplers,node,"rotation",t,ks.flatMap(x=>x[1][i]||[0,0,0,1])));anims.push(a)})});
 const j={asset:{version:"2.0",generator:"BlendX3D GLB Pro"},scene:0,scenes:[{nodes:roots}],nodes,meshes,materials:mats,accessors:ac,bufferViews:bv,buffers:[{byteLength:off}]};
 if(texs.length){j.textures=texs;j.images=imgs;j.samplers=[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}]}if(skins.length)j.skins=skins;if(anims.length)j.animations=anims;
 const tot=new Uint8Array(off);let p=0;chunks.forEach(c=>{tot.set(c,p);p+=c.length});const js=new TextEncoder().encode(JSON.stringify(j)),jl=(js.length+3)&~3,bl=(off+3)&~3,out=new Uint8Array(28+jl+bl),dv=new DataView(out.buffer);
 dv.setUint32(0,0x46546C67,true);dv.setUint32(4,2,true);dv.setUint32(8,out.length,true);dv.setUint32(12,jl,true);dv.setUint32(16,0x4E4F534A,true);out.fill(32,20,20+jl);out.set(js,20);dv.setUint32(20+jl,bl,true);dv.setUint32(24+jl,0x004E4942,true);out.set(tot,28+jl);
 dl(new Blob([out],{type:"model/gltf-binary"}),"blendx3d_pro.glb");toast("Exported GLB: "+list.length+" mesh(es), "+mats.length+" material(s), "+imgs.length+" texture(s), "+skins.length+" rig(s), "+anims.length+" animation(s)")}
MENUS.Add=(f=>()=>[...f(),SEP,mi("Export GLB Pro (rig, textures, animation)",()=>{try{exportGLB()}catch(e){toast("GLB export failed: "+e.message)}})])(MENUS.Add);
window.BXGLB={exportGLB};
})();
