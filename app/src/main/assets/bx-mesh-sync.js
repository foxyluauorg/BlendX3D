(function(root){
'use strict';
// Mesh mirror: JS scene -> native. Geometry is only re-serialised when its signature changes, and every payload is
// tagged with that signature so the native renderer can acknowledge exactly which geometry it is drawing (see bx-native.js).
const sent=new Map();      // id -> payload tag that native has accepted
const r6=v=>Math.round(v*1e6)/1e6;
const serials=new WeakMap();let nextSerial=1;
const ser=a=>{if(!a)return'-';let s=serials.get(a);if(!s){s=nextSerial++;serials.set(a,s)}return s+'.'+(a.version|0)};
function firstMap(o){const m=Array.isArray(o.material)?o.material[0]:o.material;return m&&(m.map||m.normalMap||m.roughnessMap||m.metalnessMap||m.emissiveMap||m.aoMap)||null}
// Signature of everything that feeds the mesh payload (positions, index, normals, uvs incl. baked texture transform).
function geoSig(o){
 const g=o&&o.geometry,a=g&&g.attributes,p=a&&a.position;if(!p)return'';
 const t=firstMap(o);
 const tt=t?[t.uuid,t.repeat&&t.repeat.x,t.repeat&&t.repeat.y,t.offset&&t.offset.x,t.offset&&t.offset.y,t.flipY].join(','):'-';
 return [g.uuid,p.count,ser(p),ser(g.index),ser(a.normal),ser(a.uv),tt].join('|').slice(0,240);
}
function sync(objects){
 const bridge=root.BXMeshMirror;if(!bridge)return false;
 const live=new Set();let ok=true;
 for(const o of objects){
  if(!o?.isMesh||o.isSkinnedMesh||o.isInstancedMesh||o.morphTargetInfluences)continue;
  const p=o.geometry?.attributes?.position, ix=o.geometry?.index,id=String(o.uuid);
  if(!p||p.itemSize!==3||p.count>30000||p.count<3||id.length>80)continue;
  const n=ix?ix.count:p.count;if(n>180000||n%3)continue;
  live.add(id);
  const tag=geoSig(o);
  if(sent.get(id)===tag)continue;            // unchanged geometry: nothing to rebuild or resend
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
  const accepted=bridge.putTagged?bridge.putTagged(id,raw,tag):bridge.put(id,raw);
  if(accepted)sent.set(id,tag);else {if(bridge.remove(id))sent.delete(id);ok=false;}
 }
 for(const id of Array.from(sent.keys()))if(!live.has(id)){if(bridge.remove(id))sent.delete(id);else ok=false;}
 return ok;
}
root.BXGeoSig=geoSig;
root.BXSyncMeshes=function(objects){try{return sync(objects)}catch(e){return false}};
root.BXMeshSyncReset=()=>sent.clear();
})(globalThis);
