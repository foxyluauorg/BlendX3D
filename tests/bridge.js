const assert=require('assert');
require('../app/src/main/assets/bx-geometry.js');
global.THREE={BufferAttribute:class {constructor(array,itemSize){this.array=array;this.itemSize=itemSize}}};
let fallback=0;const g={attributes:{position:{array:[0,0,0,1,0,0,0,1,0],count:3,itemSize:3}},computeVertexNormals(){fallback++},setAttribute(k,v){this.attributes[k]=v}};
assert.equal(BXRecalculateNormals(g),'three');
global.BXGeometry={normals(p,i){assert.deepEqual(JSON.parse(i),[0,1,2]);return '[0,0,1,0,0,1,0,0,1]'}};
assert.equal(BXRecalculateNormals(g),'native');assert.equal(g.attributes.normal.array[2],1);
for(const bad of [null,'oops','[0]','[0,0,2,0,0,1,0,0,1]']){BXGeometry.normals=()=>bad;assert.equal(BXRecalculateNormals(g),'three')}
BXGeometry.normals=()=>{throw Error()};assert.equal(BXRecalculateNormals(g),'three');assert.equal(fallback,6);
console.log('bridge tests passed');
