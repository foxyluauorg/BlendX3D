'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('app/src/main/assets/index.html', 'utf8');
const start = html.indexOf('  function drag(e){if(!grab||e.pointerId!==grab.id||!selObj)return;');
const end = html.indexOf('\n  function stop(){grab=null}', start);
assert(start >= 0 && end > start, 'canonical touch transform handler must exist');

const scale = { x: 1, y: 2, z: 3, multiplyScalar(k) { this.x *= k; this.y *= k; this.z *= k; } };
const object = { scale, rotations: [], rotateOnWorldAxis(axis, angle) { this.rotations.push({ axis, angle }); } };
const context = { grab: { m: 's', id: 7, d: 10 }, selObj: object,
  BX: { cam: { position: { y: 5 } } }, dirty: false };
vm.runInNewContext(html.slice(start, end) + '\nthis.run=drag;', context, { timeout: 1000 });
context.run({ pointerId: 7, clientX: 6, clientY: 8 });
assert.equal(scale.x, 1, 'distance remains 10, so scale should remain unchanged');
context.run({ pointerId: 7, clientX: 12, clientY: 16 });
assert.equal(scale.x, 2, 'radial scale handle must double X scale when pointer radius doubles');
assert.equal(scale.y, 4);
assert.equal(scale.z, 6);
assert.equal(context.grab.d, 20, 'scale drag must update its distance baseline');
assert.equal(context.dirty, true, 'scale drag must mark the project dirty');

context.grab = { m: 'r', id: 8, a: 0, d: 10 };
context.dirty = false;
context.run({ pointerId: 8, clientX: 0, clientY: 10 });
assert.equal(object.rotations.length, 1, 'rotation handle must apply a world-axis rotation');
assert.ok(Math.abs(object.rotations[0].angle + Math.PI / 2) < 1e-9,
  'rotation drag must apply the signed angular delta');
assert.equal(object.rotations[0].axis.x, 0);
assert.equal(object.rotations[0].axis.y, 1);
assert.equal(object.rotations[0].axis.z, 0);
assert.equal(context.dirty, true, 'rotation drag must mark the project dirty');
console.log('PASS: touch rotation and uniform scale handles update transforms and dirty state');
