const a=require('node:assert/strict'),{retime,mirrorPose,normalizeWeights}=require('../www/js/79-rig-workflow.js');
const keys=new Map([[1,'a'],[2,'b']]);a.deepEqual([...retime(keys,2,3)],[[5,'a'],[7,'b']]);a.throws(()=>retime(keys,.1,0));a.throws(()=>retime(keys,1,-3));a.equal(keys.size,2);
const bones=[{n:'Arm.L',q:{x:1,y:2,z:3,w:4}},{n:'Arm.R',q:{x:5,y:6,z:7,w:8}}];a.deepEqual(mirrorPose(bones),[[5,-6,-7,8],[1,-2,-3,4]]);a.throws(()=>mirrorPose([bones[0],bones[0]]));
const w=normalizeWeights([{0:1,1:3,2:9,3:-1,99:100},{}],4,2);a.deepEqual(w,[{1:.25,2:.75},{}]);console.log('Rig workflow tests passed');
