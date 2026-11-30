const assert=require('assert');require('../app/src/main/assets/bx-mesh-sync.js');
let puts=0,removes=0,accept=true;let data=[0,0,0,1,0,0,0,1,0];
const p={itemSize:3,count:3,version:0,getX:i=>data[i*3],getY:i=>data[i*3+1],getZ:i=>data[i*3+2]};
const m={uuid:'a',isMesh:true,geometry:{uuid:'G',attributes:{position:p}}};
global.BXMeshMirror={put(id,raw){puts++;assert.equal(JSON.parse(raw).vertices.length,9);return accept},remove(){removes++;return true}};
// same-signature meshes are not re-serialised; edits bump the BufferAttribute version exactly like Three.js needsUpdate
assert(BXSyncMeshes([m]));assert(BXSyncMeshes([m]));assert.equal(puts,1);
data[0]=2;p.version++;assert(BXSyncMeshes([m]));assert.equal(puts,2);
accept=false;data[0]=3;p.version++;assert(!BXSyncMeshes([m]));assert.equal(removes,1);
accept=true;assert(BXSyncMeshes([m]));m.isSkinnedMesh=true;assert(BXSyncMeshes([m]));assert.equal(removes,2);
m.isSkinnedMesh=false;data[0]=NaN;p.version++;assert(!BXSyncMeshes([m]));
// tagged puts: the native side echoes the tag back, JS compares with BXGeoSig
data[0]=0;p.version++;BXMeshSyncReset();
const tags=[];global.BXMeshMirror={putTagged(id,raw,tag){tags.push([id,tag]);return true},remove(){return true}};
assert(BXSyncMeshes([m]));assert.equal(tags.length,1);assert.equal(tags[0][1],BXGeoSig(m));
assert(BXSyncMeshes([m]));assert.equal(tags.length,1);
const before=BXGeoSig(m);m.geometry.attributes.position={...p,version:0};assert.notEqual(BXGeoSig(m),before); // replaced attribute => new signature even at version 0
m.geometry.attributes.position=p;
const tex={uuid:'T',repeat:{x:1,y:1},offset:{x:0,y:0},flipY:true};m.material={map:tex};const s1=BXGeoSig(m);tex.repeat.x=2;assert.notEqual(BXGeoSig(m),s1); // baked uv transform is part of the signature
console.log('mesh sync tests passed');
