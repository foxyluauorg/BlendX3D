(function(root){
'use strict';
const sent=new Map();
const r6=v=>Math.round(v*1e6)/1e6;
function firstMap(o){const m=Array.isArray(o.material)?o.material[0]:o.material;return m&&(m.map||m.normalMap||m.roughnessMap||m.metalnessMap||m.emissiveMap||m.aoMap)||null}
function sync(objects){
 const bridge=root.BXMeshMirror;if(!bridge)return false;
 const live=new Set();let ok=true;
 for(const o of objects){
  if(!o?.isMesh||o.isSkinnedMesh||o.isInstancedMesh||o.morphTargetInfluences)continue;
  const p=o.geometry?.attributes?.position, ix=o.geometry?.index,id=String(o.uuid);
  if(!p||p.itemSize!==3||p.count>30000||p.count<3||id.length>80)continue;
  const n=ix?ix.count:p.count;if(n>180000||n%3)continue;
  live.add(id);
  const vertices=[],indices=[];
  for(let i=0;i<p.count;i++)vertices.push(r6(p.getX(i)),r6(p.getY(i)),r6(p.getZ(i)));
  for(let i=0;i<n;i++)indices.push(ix?ix.getX(i):i);
  if(!vertices.every(Number.isFinite)||!indices.every(i=>Number.isInteger(i)&&i>=0&&i<p.count)){live.delete(id);ok=false;continue;}
  const payload={vertices,indices};
  const nr=o.geometry.attributes.normal;
  if(nr&&nr.itemSize===3&&nr.count===p.count){const normals=[];for(let i=0;i<p.count;i++)normals.push(r6(nr.getX(i)),r6(nr.getY(i)),r6(nr.getZ(i)));if(normals.every(Number.isFinite))payload.normals=normals;}
  const uv=o.geometry.attributes.uv;
  if(uv&&uv.itemSize===2&&uv.count===p.count){
   const tm=firstMap(o),flip=!tm||tm.flipY!==false;
   const rx=Number.isFinite(tm?.repeat?.x)?tm.repeat.x:1,ry=Number.isFinite(tm?.repeat?.y)?tm.repeat.y:1,ox=Number.isFinite(tm?.offset?.x)?tm.offset.x:0,oy=Number.isFinite(tm?.offset?.y)?tm.offset.y:0;
   const uvs=[];for(let i=0;i<p.count;i++){const u=uv.getX(i)*rx+ox,v=uv.getY(i)*ry+oy;uvs.push(r6(u),r6(flip?1-v:v))}
   if(uvs.every(Number.isFinite))payload.uvs=uvs;
  }
  const raw=JSON.stringify(payload);
  if(sent.get(id)===raw)continue;
  if(bridge.put(id,raw))sent.set(id,raw);else {if(bridge.remove(id))sent.delete(id);ok=false;}
 }
 for(const id of sent.keys())if(!live.has(id)){if(bridge.remove(id))sent.delete(id);else ok=false;}
 return ok;
}
root.BXSyncMeshes=function(objects){try{return sync(objects)}catch(e){return false}};
})(globalThis);
