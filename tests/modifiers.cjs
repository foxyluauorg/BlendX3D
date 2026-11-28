const assert=require('node:assert/strict');const F=require('../www/js/38-mod-stack.js');
const mesh=()=>({V:[[1,2,3],[2,2,3],[1,3,3]],T:[[0,1,2]],s:1});
let m=mesh();F.Array.run(m,{count:2,offset:1,offsetY:2,offsetZ:3});assert.deepEqual(m.V[3],[2,4,6]);assert.deepEqual(m.T[1],[3,4,5]);
for(let axis=0;axis<3;axis++){m=mesh();F['Mirror X'].run(m,{axis});assert.equal(m.T.length,2);assert.equal(m.V[3][axis],-m.V[0][axis]);}console.log('modifier axis tests passed');
