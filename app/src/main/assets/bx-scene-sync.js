(function(root){
'use strict';
// Scene mirror: camera/lens, meshes + PBR material description, lights, environment flags, selection.
// The HTML scene is the single authoritative scene state; object ids are the Three.js uuids (stable for the object's lifetime).
// This is a slow-path metadata mirror; per-frame camera/transform/visibility deltas travel on the fast path in bx-native.js.
const unit=(v,d)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):d;
const num=(v,d,lo,hi)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):d;
function material(o){
 const m=Array.isArray(o.material)?o.material[0]:o.material;
 return {color:[unit(m?.color?.r,.72),unit(m?.color?.g,.76),unit(m?.color?.b,.82)],roughness:unit(m?.roughness,.65),metalness:unit(m?.metalness,0)};
}
const imgOf=t=>t&&t.image?t.image:null;
const tkey=t=>t&&imgOf(t)?String(t.uuid||'t')+':'+(t.version|0):null;
// Stable ids for texture payloads. metalRough is composited from roughnessMap (G) and metalnessMap (B).
function mapKeys(m){
 if(!m)return {};
 const mr=(m.roughnessMap||m.metalnessMap)?'mr:'+(tkey(m.roughnessMap)||'-')+'/'+(tkey(m.metalnessMap)||'-'):null;
 return {base:tkey(m.map),normal:tkey(m.normalMap),metalRough:mr,emissive:tkey(m.emissiveMap),occlusion:tkey(m.aoMap)};
}
function pbr(o){
 const m=Array.isArray(o.material)?o.material[0]:o.material;
 const k=mapKeys(m),maps={};for(const n in k)if(k[n])maps[n]=k[n].slice(0,120);
 const side=m?.side===2;
 return {
  emissive:[unit(m?.emissive?.r,0),unit(m?.emissive?.g,0),unit(m?.emissive?.b,0)],
  emissiveIntensity:num(m?.emissiveIntensity,1,0,20),
  opacity:unit(m?.opacity,1),transparent:!!m?.transparent,alphaTest:unit(m?.alphaTest,0),
  doubleSided:side,
  cast:o.castShadow!==false,receive:o.receiveShadow!==false,
  normalScale:num(m?.normalScale?.x,1,0,10),
  maps
 };
}
function light(l){
 const e=l.matrixWorld?.elements;if(!e||e.length!==16||!e.every(Number.isFinite))return null;
 const pos=[e[12],e[13],e[14]];
 let dir=[-e[8],-e[9],-e[10]];
 if(l.target&&l.target.position){const t=l.target.matrixWorld?.elements;const tp=(t&&Number.isFinite(t[12]))?[t[12],t[13],t[14]]:[l.target.position.x,l.target.position.y,l.target.position.z];dir=[tp[0]-pos[0],tp[1]-pos[1],tp[2]-pos[2]];}
 const len=Math.hypot(...dir);dir=len>1e-9&&Number.isFinite(len)?dir.map(v=>v/len):[0,-1,0];
 const type=l.isDirectionalLight?'directional':l.isPointLight?'point':l.isSpotLight?'spot':l.isHemisphereLight?'hemisphere':l.isAmbientLight?'ambient':null;
 if(!type)return null;
 const c=l.color||{};
 return {id:String(l.uuid).slice(0,80),type,visible:l.visible!==false,color:[unit(c.r,1),unit(c.g,1),unit(c.b,1)],
  ground:l.groundColor?[unit(l.groundColor.r,.4),unit(l.groundColor.g,.4),unit(l.groundColor.b,.4)]:null,
  intensity:num(l.intensity,1,0,1000),position:pos,direction:dir,distance:num(l.distance,0,0,1e6),
  angle:num(l.angle,Math.PI/6,.01,Math.PI/2),penumbra:unit(l.penumbra,0),decay:num(l.decay,2,0,4),castShadow:!!l.castShadow};
}
const effVisible=o=>{for(let p=o;p;p=p.parent)if(p.visible===false)return false;return true};
function snapshot(objects,camera,ctx){
 const meshes=[];
 for(const o of objects){
  if(!o || !o.isMesh || !o.geometry || meshes.length>=512) continue;
  const matrix=Array.from(o.matrixWorld.elements);
  if(matrix.length!==16 || !matrix.every(Number.isFinite)) continue;
  meshes.push({id:String(o.uuid).slice(0,80),matrix,visible:effVisible(o),unsupported:!!(o.isSkinnedMesh||o.isInstancedMesh||o.morphTargetInfluences),material:material(o),pbr:pbr(o),vertices:o.geometry.attributes.position?.count||0});
 }
 const out={meshes,camera:Array.from(camera.matrixWorld.elements)};
 if(camera.isPerspectiveCamera||Number.isFinite(camera.fov))out.lens={fov:num(camera.fov,50,5,150),near:num(camera.near,.1,1e-4,1e3),far:num(camera.far,1000,1,1e6),aspect:num(camera.aspect,1,.1,10)};
 if(ctx){
  const lights=[];
  if(ctx.scene&&ctx.scene.traverse)ctx.scene.traverse(x=>{if(x&&x.isLight&&lights.length<16){const l=light(x);if(l)lights.push(l)}});
  out.lights=lights;
  const bg=ctx.scene?.background;const sm=ctx.renderer?.shadowMap;
  out.env={background:bg&&bg.isColor?[unit(bg.r,.1),unit(bg.g,.1),unit(bg.b,.12)]:null,shadows:!!(sm&&sm.enabled),softShadows:!!(sm&&(sm.type===2||sm.type===3))};
  if(ctx.selected)out.selected=String(ctx.selected.uuid).slice(0,80);
 }
 return JSON.stringify(out);
}
root.BXSceneSnapshot=snapshot;root.BXMapKeys=mapKeys;
let last='';
root.BXSyncScene=function(objects,camera,ctx){
 try{if(!root.BXSceneMirror)return false;const s=snapshot(objects,camera,ctx);if(s===last)return true;if(root.BXSceneMirror.update(s)){last=s;return true}}catch(e){}return false;
};
})(globalThis);
