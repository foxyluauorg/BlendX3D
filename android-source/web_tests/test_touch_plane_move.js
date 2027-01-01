'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('app/src/main/assets/index.html', 'utf8');
const start = html.indexOf('  function dragMove(e){');
const end = html.indexOf('\n  canvas.addEventListener("pointerdown",e=>{', start);
assert(start >= 0 && end > start, 'canonical move-gizmo drag handler must exist');

class Vec3 {
  constructor(x=0,y=0,z=0){ this.x=x; this.y=y; this.z=z; }
  clone(){ return new Vec3(this.x,this.y,this.z); }
  copy(v){ this.x=v.x; this.y=v.y; this.z=v.z; return this; }
  set(x,y,z){ this.x=x; this.y=y; this.z=z; return this; }
}
const object = { position: new Vec3(1,2,3) };
let label = '';
const context = {
  selObj: object,
  hd: { mode: 'plane', P0: object.position.clone(), pl: {}, X0: new Vec3(0,0,0) },
  inc: () => 0.5,
  ndc: e => e,
  cam: {},
  rc2: {
    setFromCamera(){},
    ray: { intersectPlane(_plane, target){ return target.set(2,0,-1); } }
  },
  THREE: { Vector3: Vec3 },
  showLbl: (_e, value) => { label = value; },
  f3: value => (value >= 0 ? '+' : '') + Number(value.toFixed(3)),
  dirty: false
};
vm.runInNewContext(html.slice(start, end) + '\nthis.run=dragMove;', context, { timeout: 1000 });
context.run({ clientX: 120, clientY: 80 });
assert.equal(object.position.x, 3, 'plane drag must apply horizontal displacement');
assert.equal(object.position.y, 2, 'plane drag must preserve the object height');
assert.equal(object.position.z, 2, 'plane drag must apply depth displacement');
assert.equal(context.dirty, true, 'plane drag must mark project dirty');
assert.match(label, /X \+2  Y \+1 m/, 'plane drag label must reflect applied world-axis displacement');
console.log('PASS: touch plane-mode drag updates X/Z, preserves height and marks project dirty');
