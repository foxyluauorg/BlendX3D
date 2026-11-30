const assert=require('assert');
const A='../app/src/main/assets/';
require(A+'bx-scene-sync.js');require(A+'bx-mesh-sync.js');require(A+'bx-texture-sync.js');
const M=Array(16).fill(0).map((_,i)=>i%5===0?1:0);
const color=(r,g,b)=>({r,g,b,isColor:true});
// ---- scene: pbr, lights, env, lens, selection ----
const tex={uuid:'T1',version:2,image:{width:4,height:4},flipY:true,repeat:{x:2,y:1},offset:{x:0,y:0}};
const mat={color:color(1,.5,.25),roughness:.4,metalness:.9,emissive:color(.1,0,0),emissiveIntensity:2,opacity:.5,transparent:true,side:2,map:tex,roughnessMap:{uuid:'R',version:0,image:{}},metalnessMap:{uuid:'MM',version:0,image:{}}};
const mesh={uuid:'m1',isMesh:true,geometry:{attributes:{position:{count:3}}},matrixWorld:{elements:M},visible:true,material:mat,castShadow:true,receiveShadow:false};
const camera={matrixWorld:{elements:M},isPerspectiveCamera:true,fov:60,near:.1,far:500,aspect:1.5};
const sun={isLight:true,uuid:'L1',isDirectionalLight:true,color:color(1,1,1),intensity:1.5,castShadow:true,visible:true,matrixWorld:{elements:M.slice(0,12).concat([5,10,5,1])},target:{position:{x:0,y:0,z:0},matrixWorld:{elements:M}}};
const pt={isLight:true,uuid:'L2',isPointLight:true,color:color(1,.5,0),intensity:2,distance:20,decay:2,matrixWorld:{elements:M.slice(0,12).concat([1,2,3,1])}};
const amb={isLight:true,uuid:'L3',isAmbientLight:true,color:color(1,1,1),intensity:.75,matrixWorld:{elements:M}};
const junk={isLight:true,uuid:'L4',isPointLight:true,color:color(1,1,1),intensity:1,matrixWorld:{elements:[NaN]}};
const scene={background:color(.2,.2,.2),traverse(f){[sun,pt,amb,junk,{isMesh:true}].forEach(f)}};
const renderer={shadowMap:{enabled:true,type:3}};
const s=JSON.parse(BXSceneSnapshot([mesh],camera,{scene,renderer,selected:mesh}));
const m0=s.meshes[0];
assert.deepStrictEqual(m0.material,{color:[1,.5,.25],roughness:.4,metalness:.9});
assert.deepStrictEqual(m0.pbr.emissive,[.1,0,0]);assert.equal(m0.pbr.emissiveIntensity,2);assert.equal(m0.pbr.opacity,.5);assert(m0.pbr.transparent&&m0.pbr.doubleSided&&m0.pbr.cast&&!m0.pbr.receive);
assert.deepStrictEqual(m0.pbr.maps,{base:'T1:2',metalRough:'mr:R:0/MM:0'});
assert.deepStrictEqual(s.lens,{fov:60,near:.1,far:500,aspect:1.5});
assert.equal(s.lights.length,3);
const d=s.lights.find(l=>l.type==='directional');assert(d.castShadow&&Math.abs(Math.hypot(...d.direction)-1)<1e-9&&d.direction[1]<0&&d.direction[0]<0);
const p=s.lights.find(l=>l.type==='point');assert.deepStrictEqual(p.position,[1,2,3]);assert.equal(p.distance,20);
assert(s.lights.find(l=>l.type==='ambient'));
assert.deepStrictEqual(s.env,{background:[.2,.2,.2],shadows:true,softShadows:true});assert.equal(s.selected,'m1');
// backwards compatible: no ctx => no lights/env keys
const old=JSON.parse(BXSceneSnapshot([mesh],camera));assert(!('lights' in old)&&!('env' in old));
// 16-light cap
const many={traverse(f){for(let i=0;i<40;i++)f({...pt,uuid:'x'+i})}};assert.equal(JSON.parse(BXSceneSnapshot([mesh],camera,{scene:many})).lights.length,16);
// ---- mesh sync: normals + uv (v flipped for flipY textures, repeat applied) ----
let got=null;global.BXMeshMirror={put(id,raw){got=JSON.parse(raw);return true},remove(){return true}};
const at=(a,n)=>({itemSize:n,count:3,getX:i=>a[i*n],getY:i=>a[i*n+1],getZ:i=>a[i*n+2]});
const gm={uuid:'g',isMesh:true,material:mat,geometry:{attributes:{position:at([0,0,0,1,0,0,0,1,0],3),normal:at([0,0,1,0,0,1,0,0,1],3),uv:at([0,0,1,0,0,.25],2)}}};
assert(BXSyncMeshes([gm]));assert.deepStrictEqual(got.normals,[0,0,1,0,0,1,0,0,1]);assert.deepStrictEqual(got.uvs,[0,1,2,1,0,.75]);
gm.material={};got=null;gm.geometry.attributes.normal.count=2;assert(BXSyncMeshes([gm]));assert(!('normals' in got));assert.deepStrictEqual(got.uvs,[0,1,1,1,0,.75]);
// float noise is rounded so JSON stays compact
gm.geometry.attributes.position=at([0.30000001192092896,0,0,1,0,0,0,1,0],3);BXSyncMeshes([gm]);assert.equal(got.vertices[0],0.3);
// ---- texture sync (canvas mocked) ----
const puts=[],removes=[];global.BXTextureMirror={put(k,mime,b64){puts.push([k,mime,b64]);return true},remove(k){removes.push(k);return true},maxEdge:()=>512};
let draws=[];
global.document={createElement(){const c={width:0,height:0,_d:null,getContext(){return{drawImage(img,x,y,w,h){draws.push([w,h])},getImageData(x,y,w,h){return{data:new Uint8ClampedArray(w*h*4).fill(100)}},createImageData(w,h){return{data:new Uint8ClampedArray(w*h*4)}},putImageData(d){c._d=d.data}}},toDataURL(){return 'data:image/png;base64,QUJD'}};return c}};
const big={uuid:'B',version:1,image:{width:2048,height:1024}};
const tm={isMesh:true,uuid:'tm',material:{map:big,roughnessMap:{uuid:'R',version:0,image:{width:8,height:8}}}};
assert(BXSyncTextures([tm]));
assert.deepStrictEqual(puts.map(p=>p[0]),['B:1','mr:R:0/-']);assert.deepStrictEqual(draws[0],[512,256]); // capped to 512 edge, aspect preserved
assert(BXSyncTextures([tm]));assert.equal(puts.length,2); // unchanged => not resent
big.version=2;assert(BXSyncTextures([tm]));assert.equal(puts.length,3);assert.deepStrictEqual(removes,['B:1']);
tm.material={};assert(BXSyncTextures([tm]));assert.deepStrictEqual(removes.slice(1).sort(),['B:2','mr:R:0/-']);
BXTextureMirror.put=()=>false;BXTextureSyncReset();tm.material={map:big};assert(!BXSyncTextures([tm]));
console.log('render sync tests passed');
