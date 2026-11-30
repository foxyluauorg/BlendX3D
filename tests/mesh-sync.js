const assert=require('assert');require('../app/src/main/assets/bx-mesh-sync.js');
let puts=0,removes=0,accept=true;let data=[0,0,0,1,0,0,0,1,0];
const p={itemSize:3,count:3,getX:i=>data[i*3],getY:i=>data[i*3+1],getZ:i=>data[i*3+2]};
const m={uuid:'a',isMesh:true,geometry:{attributes:{position:p}}};
global.BXMeshMirror={put(id,raw){puts++;assert.equal(JSON.parse(raw).vertices.length,9);return accept},remove(){removes++;return true}};
assert(BXSyncMeshes([m]));assert(BXSyncMeshes([m]));assert.equal(puts,1);data[0]=2;assert(BXSyncMeshes([m]));assert.equal(puts,2);accept=false;data[0]=3;assert(!BXSyncMeshes([m]));assert.equal(removes,1);accept=true;assert(BXSyncMeshes([m]));m.isSkinnedMesh=true;assert(BXSyncMeshes([m]));assert.equal(removes,2);m.isSkinnedMesh=false;data[0]=NaN;assert(!BXSyncMeshes([m]));console.log('mesh sync tests passed');
