const assert=require('assert');require('../app/src/main/assets/bx-scene-sync.js');
const matrixWorld={elements:Array(16).fill(1)};const camera={matrixWorld};const mesh={uuid:'a',isMesh:true,geometry:{attributes:{position:{count:3}}},matrixWorld,visible:true};
let calls=0;global.BXSceneMirror={update(s){calls++;assert.equal(JSON.parse(s).meshes[0].vertices,3);return true}};
assert(BXSyncScene([mesh],camera));assert(BXSyncScene([mesh],camera));assert.equal(calls,1);mesh.visible=false;assert(BXSyncScene([mesh],camera));assert.equal(calls,2);mesh.isSkinnedMesh=true;assert(JSON.parse(BXSceneSnapshot([mesh],camera)).meshes[0].unsupported);delete global.BXSceneMirror;assert(!BXSyncScene([mesh],camera));console.log('scene sync tests passed');
mesh.material={color:{r:2,g:-1,b:.5},roughness:NaN,metalness:.8};
assert.deepStrictEqual(JSON.parse(BXSceneSnapshot([mesh],camera)).meshes[0].material,{color:[1,0,.5],roughness:.65,metalness:.8});
console.log('material sync tests passed');
