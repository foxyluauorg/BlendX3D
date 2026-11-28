const assert=require('node:assert/strict'),{clean,capture,apply}=require('../www/js/78-morph-persistence.js');
const d={relative:true,targets:[{name:'Smile',data:[1,2,3],weight:.4}],tracks:{Smile:{0:0,20:1}},modes:{Smile:'smooth'}};
assert.equal(clean(d,1).tracks.Smile[20],1);assert.throws(()=>clean(d,2));assert.throws(()=>clean({...d,tracks:{Smile:{'-1':1}}},1));assert.throws(()=>clean({...d,targets:[...d.targets,...d.targets]},1));
class BufferAttribute{constructor(array,itemSize){this.array=array;this.itemSize=itemSize}}
const g={attributes:{position:{count:1}},morphAttributes:{},clone(){return {...this,morphAttributes:{}}}};
const o={geometry:g,userData:{},updateMorphTargets(){this.morphTargetDictionary={Smile:0};this.morphTargetInfluences=[0]}};
apply(o,JSON.parse(JSON.stringify(d)),{BufferAttribute});assert.equal(o.morphTargetInfluences[0],.4);assert.deepEqual(JSON.parse(JSON.stringify(capture(o))),d);assert.equal(g.morphAttributes.position,undefined);console.log('morph persistence round trip passed');
