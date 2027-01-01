'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('app/src/main/assets/index.html', 'utf8');
const start = html.indexOf('let tapStart=null;');
const end = html.indexOf('/* ---------- F3X-style move tool ---------- */', start);
assert(start >= 0 && end > start, 'canonical viewport tap-selection block must exist');

const listeners = new Map();
const canvas = {
  addEventListener(type, fn) {
    const list = listeners.get(type) || [];
    list.push(fn);
    listeners.set(type, list);
  }
};
const windowListeners = new Map();
const parent = { name: 'Cube', visible: true };
const child = { name: 'CubeMesh', parent };
let hits = [{ object: child }];
class Raycaster {
  constructor() { this.params = { Line: {} }; Raycaster.last = this; }
  setFromCamera(ndc, camera) { this.ndc = ndc; this.camera = camera; }
  intersectObjects(objects) { this.objects = objects; return hits; }
}
class Vector2 { constructor(x, y) { this.x = x; this.y = y; } }

const selected = [];
let now = 100;
const ptrs = new Map();
const context = {
  canvas,
  window: {
    addEventListener(type, fn) {
      const list = windowListeners.get(type) || [];
      list.push(fn);
      windowListeners.set(type, list);
    }
  },
  innerWidth: 1000,
  innerHeight: 800,
  performance: { now: () => now },
  THREE: { Raycaster, Vector2 },
  cam: {},
  objs: [parent],
  tool: 'select',
  ptrs,
  rd: null,
  hd: null,
  rdEnd() {},
  endMove() {},
  select(object) { selected.push(object); },
  up(event) { ptrs.delete(event.pointerId); }
};

// Match the viewport's earlier pointer bookkeeping listener ordering.
canvas.addEventListener('pointerdown', event => {
  ptrs.set(event.pointerId, { x: event.clientX, y: event.clientY });
});
canvas.addEventListener('pointerup', context.up);
vm.runInNewContext(html.slice(start, end), context, { timeout: 1000 });

const fire = (type, event) => {
  for (const listener of listeners.get(type) || []) listener(event);
};
const tap = (x1 = 200, y1 = 160, x2 = x1, y2 = y1, elapsed = 100) => {
  now = 100;
  fire('pointerdown', {
    pointerId: 1, button: 0, altKey: false, clientX: x1, clientY: y1
  });
  now = 100 + elapsed;
  fire('pointerup', {
    pointerId: 1, button: 0, clientX: x2, clientY: y2
  });
};

tap();
assert.equal(selected.at(-1), parent,
  'tap on child mesh must select its owning scene object');
assert.equal(Raycaster.last.ndc.x, -0.6,
  'tap x coordinate must map to viewport NDC');
assert.equal(Raycaster.last.ndc.y, 0.6,
  'tap y coordinate must map to viewport NDC');

const count = selected.length;
tap(200, 160, 220, 160, 100);
assert.equal(selected.length, count, 'drag must not be interpreted as a tap');
tap(200, 160, 200, 160, 400);
assert.equal(selected.length, count, 'long press must not be interpreted as a tap');

hits = [];
tap();
assert.equal(selected.at(-1), null, 'tap on empty viewport must clear selection');
assert.equal(selected.length, count + 1);

console.log('PASS: semantic viewport tap selection, child-to-owner resolution, drag/long-press rejection, empty-space deselection');
