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
  addScaledVector(v,s){ this.x+=v.x*s; this.y+=v.y*s; this.z+=v.z*s; return this; }
}
const object = { position: new Vec3(2,3,4) };
const axis = new Vec3(1,0,0);
const arrow = { userData: { d: { n: 'X' }, sg: 1 } };
let label = '', step = 0.5;
const context = {
  selObj: object,
  hd: { mode: 'axis', P0: object.position.clone(), u: axis, t0: 0, arrow },
  inc: () => step,
  axisParam: () => 1.24,
  showLbl: (_e, value) => { label = value; },
  f3: value => (value >= 0 ? '+' : '') + Number(value.toFixed(3)),
  rc2: {},
  dirty: false
};
vm.runInNewContext(html.slice(start, end) + '\nthis.run=dragMove;', context, { timeout: 1000 });
context.run({ clientX: 100, clientY: 100 });
assert.equal(object.position.x, 3, 'axis drag must apply snapped displacement to object position');
assert.equal(object.position.y, 3);
assert.equal(object.position.z, 4);
assert.equal(context.dirty, true, 'transform must mark project dirty');
assert.match(label, /X \+1 m/, 'axis drag must expose the applied displacement');

context.hd = { mode: 'axis', P0: object.position.clone(), u: axis, t0: 0, arrow };
step = 0;
context.axisParam = () => -0.25;
context.run({ clientX: 100, clientY: 100 });
assert.equal(object.position.x, 2.75, 'unsnapped reverse drag must preserve signed displacement');
console.log('PASS: touch move-gizmo axis drag applies snapped and unsnapped coordinates and marks project dirty');
