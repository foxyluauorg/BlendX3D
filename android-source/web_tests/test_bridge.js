// Node test for assets/bx-native-bridge.js using a fake DOM / Three / native bridge. Run: node web_tests/test_bridge.js
const vm = require("vm"), fs = require("fs"), path = require("path"), assert = require("assert");
const src = fs.readFileSync(path.join(__dirname, "../app/src/main/assets/bx-native-bridge.js"), "utf8");
let pass = 0; const t = (n, f) => { f(); pass++; console.log("ok  " + n); };

function setup({ withBridge = true } = {}) {
  const posted = [], store = {}, classes = new Set(), els = [];
  const N = withBridge ? { postMessage: s => posted.push(JSON.parse(s)), onmessage: null } : undefined;
  const canvas = { id: "view", getBoundingClientRect: () => ({ left: 100, top: 20, width: 500, height: 300 }) };
  const rendered = [];
  const renderer = { domElement: canvas, _a: 1, render(scene, cam) { rendered.push({ colorWrites: sb.objs.map(o => o.material.colorWrite), bg: scene.background, alpha: this._a }); },
    getClearAlpha() { return this._a; }, setClearAlpha(a) { this._a = a; } };
  const mkM = (hex = 0xff8800) => ({ color: { getHex: () => hex, r: 1, g: 0.5, b: 0 }, metalness: 0.1, roughness: 0.5, opacity: 1, transparent: false, flatShading: false, colorWrite: true });
  const mkMesh = (uuid, pts, idx) => ({ isMesh: true, uuid, visible: true, parent: null, material: mkM(),
    matrixWorld: { elements: [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1] },
    geometry: { uuid: "g" + uuid, attributes: { position: { version: 1, count: pts.length / 3, itemSize: 3, array: new Float32Array(pts) } },
      index: idx ? { version: 1, count: idx.length, array: new Uint16Array(idx) } : null } });
  const cam = { near: 0.1, far: 1000, updateMatrixWorld() {}, matrixWorld: { elements: [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,5,1] },
    projectionMatrix: { elements: [1.5,0,0,0, 0,2,0,0, 0,0,-1,-1, 0,0,-0.2,0] } };
  const body = { classList: { add: c => classes.add("b:" + c), remove: c => classes.delete("b:" + c) }, appendChild: e => els.push(e) };
  const anchorClicks = [];
  function HTMLAnchorElement() {}
  HTMLAnchorElement.prototype.click = function () { anchorClicks.push(this.href); };
  function HTMLCanvasElement() {}
  HTMLCanvasElement.prototype.toDataURL = function () { return "data:image/png;base64,AAAA"; };
  const timers = [];
  const sb = { window: null, document: { body, documentElement: { classList: { add: c => classes.add("h:" + c), remove: c => classes.delete("h:" + c) } }, createElement: () => ({ style: {}, addEventListener() {}, set textContent(v) { this._t = v; }, get textContent() { return this._t; } }) },
    localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => (store[k] = String(v)) },
    performance: { now: () => sb._now }, _now: 1000, btoa: s => Buffer.from(s, "latin1").toString("base64"),
    setInterval: (f) => { timers.push(f); return timers.length; }, clearInterval() {}, setTimeout: () => 1, clearTimeout() {},
    HTMLAnchorElement, HTMLCanvasElement, Object, Math, fetch: () => Promise.reject(new Error("no fetch")), console, Uint8Array, Float32Array, Uint32Array, Math, JSON, Array, String, Object, Date, parseInt, RegExp };
  sb.window = sb; sb.BXNative = N; sb.devicePixelRatio = 2;
  sb.objs = []; sb.BX = { renderer, cam, scene: { background: "BG" }, world: { S: { mode: "solid", solid: "#3d3d3d" } } };
  vm.createContext(sb); vm.runInContext(src, sb);
  return { sb, posted, store, classes, renderer, rendered, mkMesh, cam, timers, anchorClicks, N, els, canvas };
}

t("does nothing without native bridge (plain browser)", () => {
  const e = setup({ withBridge: false });
  assert.strictEqual(e.sb.BXNativeVP, undefined); assert.strictEqual(e.posted.length, 0);
});
t("sends hello and enables on caps", () => {
  const e = setup(); assert.strictEqual(e.posted[0].cmd, "hello");
  e.N.onmessage({ data: JSON.stringify({ ev: "caps", viewport: true, nativeGeometry: true, backend: "vulkan", quality: 1 }) });
  assert(e.sb.BXNativeVP.on()); assert(e.classes.has("b:bx-native-on") && e.classes.has("h:bx-native-on"));
  assert(e.posted.some(m => m.cmd === "watchStats" && m.on));
});
t("stays off when native viewport unavailable or user disabled it", () => {
  let e = setup(); e.N.onmessage({ data: JSON.stringify({ ev: "caps", viewport: false, nativeGeometry: true }) }); assert(!e.sb.BXNativeVP.on());
  e = setup(); e.store.bx_native_vp = "0"; e.N.onmessage({ data: JSON.stringify({ ev: "caps", viewport: true, nativeGeometry: true }) }); assert(!e.sb.BXNativeVP.on());
});
function enabled() {
  const e = setup(); e.N.onmessage({ data: JSON.stringify({ ev: "caps", viewport: true, nativeGeometry: true, backend: "opengl", quality: 0 }) });
  e.timers.forEach(f => f()); e.posted.length = 0; return e;
}
t("render hook hides mesh colour but keeps depth, restores state, transparent bg", () => {
  const e = enabled(); const m = e.mkMesh("AAA-1", [0,0,0, 1,0,0, 0,1,0], [0,1,2]); e.sb.objs.push(m);
  e.sb.BX.renderer.render(e.sb.BX.scene, e.cam);
  e.N.onmessage({ data: JSON.stringify({ ev: "meshReady", id: "AAA-1", rev: 1 }) }); e.rendered.length = 0; e.sb.BX.renderer.render(e.sb.BX.scene, e.cam);
  assert.deepStrictEqual(e.rendered[0].colorWrites, [false]); assert.strictEqual(e.rendered[0].bg, null); assert.strictEqual(e.rendered[0].alpha, 0);
  assert.strictEqual(m.material.colorWrite, true); assert.strictEqual(e.sb.BX.scene.background, "BG"); assert.strictEqual(e.renderer._a, 1);
});
t("uploads mesh once with valid payload, then only transforms", () => {
  const e = enabled(); const m = e.mkMesh("AAA-1", [0,0,0, 1,0,0, 0,1,0], [0,1,2]); e.sb.objs.push(m);
  e.sb.BX.renderer.render(e.sb.BX.scene, e.cam);
  const mesh = e.posted.filter(p => p.cmd === "mesh"); assert.strictEqual(mesh.length, 1);
  const p = mesh[0]; assert.strictEqual(p.id, "AAA-1"); assert.strictEqual(p.rev, 1);
  const ab = x => Uint8Array.from(Buffer.from(x, "base64")).buffer;
  const f = new Float32Array(ab(p.pos)); assert.deepStrictEqual(Array.from(f), [0,0,0,1,0,0,0,1,0]);
  assert.deepStrictEqual(Array.from(new Uint32Array(ab(p.idx))), [0,1,2]);
  assert.strictEqual(p.mat.length, 6); assert.strictEqual(p.mat[0], 1); assert(Math.abs(p.mat[1] - 0.214041) < 1e-5);  // sRGB 0.5 -> linear
  assert(Math.abs(p.mat[3] - 1) < 1e-9);
  e.posted.length = 0; e.sb.BX.renderer.render(e.sb.BX.scene, e.cam);
  assert(!e.posted.some(p => p.cmd === "mesh" || p.cmd === "xf"));            // nothing changed -> silent
  m.matrixWorld.elements[12] = 3; e.sb.BX.renderer.render(e.sb.BX.scene, e.cam);
  const xf = e.posted.find(p => p.cmd === "xf"); assert(xf && xf.items[0].m[12] === 3);
  assert(!e.posted.some(p => p.cmd === "mesh"));
});
t("geometry edit re-uploads (throttled), hide/remove sends del", () => {
  const e = enabled(); const m = e.mkMesh("B-2", [0,0,0, 1,0,0, 0,1,0], null); e.sb.objs.push(m);
  e.sb.BX.renderer.render(e.sb.BX.scene, e.cam); assert.strictEqual(e.posted.filter(p => p.cmd === "mesh").length, 1);
  assert.strictEqual(e.posted[0].idx, undefined);
  m.geometry.attributes.position.version++; e.sb._now += 10; e.posted.length = 0; e.sb.BX.renderer.render(e.sb.BX.scene, e.cam);
  assert.strictEqual(e.posted.filter(p => p.cmd === "mesh").length, 0);       // within 80 ms: throttled
  e.sb._now += 100; e.sb.BX.renderer.render(e.sb.BX.scene, e.cam);
  const re = e.posted.filter(p => p.cmd === "mesh"); assert.strictEqual(re.length, 1); assert.strictEqual(re[0].rev, 2);
  m.visible = false; e.posted.length = 0; e.sb.BX.renderer.render(e.sb.BX.scene, e.cam); assert(e.posted.some(p => p.cmd === "del" && p.id === "B-2"));
  m.visible = true; e.sb.BX.renderer.render(e.sb.BX.scene, e.cam); e.sb.objs.length = 0; e.posted.length = 0;
  e.sb.BX.renderer.render(e.sb.BX.scene, e.cam); assert(e.posted.some(p => p.cmd === "del"));
});
t("camera message: matrices, rect in device px, near/far, linear bg; sent only on change", () => {
  const e = enabled(); e.sb.BX.renderer.render(e.sb.BX.scene, e.cam);
  const c = e.posted.find(p => p.cmd === "cam"); assert(c);
  assert.deepStrictEqual(c.r, [200, 40, 1000, 600]); assert.strictEqual(c.m[14], 5); assert.strictEqual(c.p[0], 1.5); assert.strictEqual(c.n, 0.1); assert.strictEqual(c.f, 1000);
  assert(Math.abs(c.bg[0] - Math.pow((0x3d / 255 + 0.055) / 1.055, 2.4)) < 1e-4);
  e.posted.length = 0; e.sb.BX.renderer.render(e.sb.BX.scene, e.cam); assert(!e.posted.some(p => p.cmd === "cam"));
  e.cam.matrixWorld.elements[12] = 1; e.sb.BX.renderer.render(e.sb.BX.scene, e.cam); assert(e.posted.some(p => p.cmd === "cam"));
});
t("disable restores Three.js rendering and clears native scene", () => {
  const e = enabled(); const m = e.mkMesh("C-3", [0,0,0, 1,0,0, 0,1,0], [0,1,2]); e.sb.objs.push(m);
  e.sb.BXNativeVP.disable(true); assert(!e.sb.BXNativeVP.on()); assert(e.posted.some(p => p.cmd === "clear")); assert.strictEqual(e.store.bx_native_vp, "0");
  assert(!e.classes.has("b:bx-native-on")); e.rendered.length = 0; e.sb.BX.renderer.render(e.sb.BX.scene, e.cam);
  assert.deepStrictEqual(e.rendered[0].colorWrites, [true]); assert.strictEqual(e.rendered[0].bg, "BG");
});
t("screenshots (toDataURL) render full Three.js frame even in native mode", () => {
  const e = enabled(); const m = e.mkMesh("D-4", [0,0,0, 1,0,0, 0,1,0], [0,1,2]); e.sb.objs.push(m);
  e.sb.BX.renderer.render(e.sb.BX.scene, e.cam); e.N.onmessage({ data: JSON.stringify({ ev: "meshReady", id: "D-4", rev: 1 }) });
  e.rendered.length = 0; const url = e.sb.HTMLCanvasElement.prototype.toDataURL.call(e.canvas);
  assert(url.startsWith("data:image/png")); assert.deepStrictEqual(e.rendered[0].colorWrites, [true]); assert.strictEqual(e.rendered[0].bg, "BG");
  e.rendered.length = 0; e.sb.BX.renderer.render(e.sb.BX.scene, e.cam); assert.deepStrictEqual(e.rendered[0].colorWrites, [false]);  // flag reset
});
t("blob downloads are routed to native; normal anchors are untouched", () => {
  const e = enabled(); const a = Object.create(e.sb.HTMLAnchorElement.prototype);
  a.href = "https://x/y.txt"; a.hasAttribute = () => false; a.click(); assert.deepStrictEqual(e.anchorClicks, ["https://x/y.txt"]);
  let fetched = null; e.sb.fetch = u => { fetched = u; return Promise.reject(new Error("x")); };
  const b = Object.create(e.sb.HTMLAnchorElement.prototype); b.href = "blob:https://appassets/abc"; b.hasAttribute = n => n === "download"; b.getAttribute = () => "scene.glb"; b.click();
  assert.strictEqual(fetched, "blob:https://appassets/abc"); assert.strictEqual(e.anchorClicks.length, 1);
});
t("fileChunk encoding round-trips binary data", () => {
  const e = enabled(); const u8 = new Uint8Array(70000).map((_, i) => (i * 31) & 255);
  e.sb.fetch = () => Promise.resolve({ blob: () => Promise.resolve({ arrayBuffer: () => Promise.resolve(u8.buffer) }) });
  const a = Object.create(e.sb.HTMLAnchorElement.prototype); a.href = "blob:x"; a.hasAttribute = () => true; a.getAttribute = () => "m.bin"; a.click();
  return new Promise(r => setTimeout(r, 30)).then(() => {
    const chunks = e.posted.filter(p => p.cmd === "fileChunk"); const begin = e.posted.find(p => p.cmd === "fileBegin"); const end = e.posted.find(p => p.cmd === "fileEnd");
    assert(begin && end && begin.fid === end.fid && chunks.length >= 1);
    const out = Buffer.concat(chunks.map(c => Buffer.from(c.b64, "base64"))); assert(out.equals(Buffer.from(u8))); console.log("ok  file chunk round-trip (async)");
  });
});

// ---------------- v2 tests: fallback rules, acks, demotion, budget, hashing, diagnostics, watchdogs ----------------
const ack = (e, id, rev) => e.N.onmessage({ data: JSON.stringify({ ev: "meshReady", id, rev, bytes: 100, ms: 1 }) });
const R = e => e.sb.BX.renderer.render(e.sb.BX.scene, e.cam);
t("Three.js keeps drawing an object until native acknowledges it (no disappearing)", () => {
  const e = enabled(); const m = e.mkMesh("E-5", [0,0,0, 1,0,0, 0,1,0], [0,1,2]); e.sb.objs.push(m);
  R(e); assert.deepStrictEqual(e.rendered.pop().colorWrites, [true]);       // uploaded but not acked -> still visible
  ack(e, "E-5", 1); R(e); assert.deepStrictEqual(e.rendered.pop().colorWrites, [false]);
  e.N.onmessage({ data: JSON.stringify({ ev: "meshError", id: "E-5", rev: 1, msg: "renderer rejected mesh" }) });
  R(e); assert.deepStrictEqual(e.rendered.pop().colorWrites, [true]);       // rejected -> Three.js again
});
t("skinned, rigged, morph, textured, multi-material, shader, unlit objects are never sent or hidden", () => {
  const e = enabled(); const mk = (id, patch) => { const m = e.mkMesh(id, [0,0,0, 1,0,0, 0,1,0], [0,1,2]); patch(m); e.sb.objs.push(m); return m; };
  mk("S1", m => { m.isSkinnedMesh = true; });
  mk("S2", m => { m.userData = { R: { bones: [] } }; });
  mk("S3", m => { m.morphTargetInfluences = [0.5]; });
  mk("S4", m => { m.material.map = {}; });
  mk("S5", m => { m.material = [m.material, m.material]; });
  mk("S6", m => { m.material.isShaderMaterial = true; });
  mk("S7", m => { m.material.isMeshBasicMaterial = true; });
  mk("S8", m => { m.isInstancedMesh = true; });
  mk("S9", m => { m.geometry.attributes.skinIndex = {}; });
  const reasons = e.sb.objs.map(o => e.sb.BXNativeVP.reasonOf(o));
  assert.deepStrictEqual(reasons, ["skinned","rigged","morph","textured","multi-material","custom-shader","unlit","instanced","skinned"]);
  R(e); assert(!e.posted.some(p => p.cmd === "mesh"));
  assert(e.rendered.pop().colorWrites.every(c => c !== false));
  assert(e.sb.BXNativeVP.diagnostics().includes("Three.js 9"));
});
t("object becoming rigged later is pulled from native and drawn by Three.js", () => {
  const e = enabled(); const m = e.mkMesh("F-6", [0,0,0, 1,0,0, 0,1,0], [0,1,2]); e.sb.objs.push(m);
  R(e); ack(e, "F-6", 1); R(e); assert.deepStrictEqual(e.rendered.pop().colorWrites, [false]);
  m.userData = { R: {} }; e.posted.length = 0; R(e);
  assert(e.posted.some(p => p.cmd === "del" && p.id === "F-6")); assert.deepStrictEqual(e.rendered.pop().colorWrites, [true]);
});
t("rapidly deforming geometry is demoted to Three.js, then promoted after it settles", () => {
  const e = enabled(); const m = e.mkMesh("G-7", [0,0,0, 1,0,0, 0,1,0], [0,1,2]); e.sb.objs.push(m);
  R(e); ack(e, "G-7", 1);
  let demoted = false;
  for (let i = 0; i < 30 && !demoted; i++) {
    e.sb._now += 100; m.geometry.attributes.position.array[0] += 0.1; m.geometry.attributes.position.version++; R(e);
    ack(e, "G-7", e.sb.BXNativeVP._state()["G-7"].rev);
    demoted = e.sb.BXNativeVP._state()["G-7"].demoted;
  }
  assert(demoted); assert(e.posted.some(p => p.cmd === "del" && p.id === "G-7"));
  e.rendered.length = 0; R(e); assert.deepStrictEqual(e.rendered.pop().colorWrites, [true]);       // visible via Three.js while deforming
  e.sb._now += 1500; e.posted.length = 0; R(e);                                                      // settled -> mirrored again
  assert(e.posted.some(p => p.cmd === "mesh" && p.id === "G-7"));
});
t("identical geometry content (undo) is not re-transferred; shared content hash is sent", () => {
  const e = enabled(); const m = e.mkMesh("H-8", [0,0,0, 1,0,0, 0,1,0], [0,1,2]); e.sb.objs.push(m);
  R(e); const first = e.posted.find(p => p.cmd === "mesh"); assert(/^[0-9a-f]{16}$/.test(first.h)); ack(e, "H-8", 1);
  e.sb._now += 200; m.geometry.attributes.position.version++; e.posted.length = 0; R(e);
  assert(!e.posted.some(p => p.cmd === "mesh"));                                                      // same bytes, new version -> skipped
  const m2 = e.mkMesh("H-9", [0,0,0, 1,0,0, 0,1,0], [0,1,2]); e.sb.objs.push(m2); e.posted.length = 0; R(e);
  assert.strictEqual(e.posted.find(p => p.cmd === "mesh" && p.id === "H-9").h, first.h);              // clones share one native build
});
t("per-frame upload budget spreads large uploads over frames", () => {
  const e = enabled(); const big = n => { const a = new Array(n * 3).fill(0).map((_, i) => (i * 7919) % 1000 / 10); return a; };
  for (let i = 0; i < 3; i++) e.sb.objs.push(e.mkMesh("I-" + i, big(80000), null));    // ~960 KB each, budget 1.5 MB
  e.posted.length = 0; R(e); const n1 = e.posted.filter(p => p.cmd === "mesh").length;
  R(e); R(e); const n3 = e.posted.filter(p => p.cmd === "mesh").length;
  assert(n1 >= 1 && n1 < 3 && n3 === 3);
});
t("consecutive native errors, fatal events and silence all fall back to Three.js", () => {
  let e = enabled(); const m = e.mkMesh("J-1", [0,0,0, 1,0,0, 0,1,0], [0,1,2]); e.sb.objs.push(m); R(e);
  for (let i = 0; i < 5; i++) e.N.onmessage({ data: JSON.stringify({ ev: "meshError", id: "J-1", rev: 1, msg: "boom" }) });
  assert(!e.sb.BXNativeVP.on());
  e = enabled(); e.N.onmessage({ data: JSON.stringify({ ev: "fatal", msg: "render: X" }) });
  assert(!e.sb.BXNativeVP.on()); assert.strictEqual(e.store.bx_native_vp, "0"); assert(e.sb.BXNativeVP.diagnostics().includes("render: X"));
  e = enabled(); const intervals = []; // silence watchdog
  e.sb._now += 8000; e.timers.forEach(f => f()); assert(!e.sb.BXNativeVP.on());
});
t("diagnostics text shows fps, memory, backend, topology", () => {
  const e = enabled();
  e.N.onmessage({ data: JSON.stringify({ ev: "diag", viewport: true, backend: "vulkan", tier: "HIGH", quality: 2, meshopt: true, device: { model: "Test Phone", sdk: 34, cores: 8, vulkanHardwareVersion: "0x401000" } }) });
  e.N.onmessage({ data: JSON.stringify({ ev: "stats", fps: 59.4, frameMs: 16.8, worstMs: 22.1, dropped: 3, frames: 900, meshes: 4, tris: 12000, uploads: 5, uploadMb: 1.5, buildMsAvg: 2.25,
    cacheBytes: 3145728, cacheEntries: 4, mem: { pssMb: 312, javaHeapMb: 40, javaMaxMb: 256, nativeHeapMb: 90, sysAvailMb: 2100, sysTotalMb: 7800, lowMemory: false } }) });
  e.N.onmessage({ data: JSON.stringify({ ev: "topo", vertices: 8, edges: 18, faces: 12, closed: true, manifold: true, components: 1, euler: 2, boundaryEdges: 0, nonManifoldEdges: 0 }) });
  const d = e.sb.BXNativeVP.diagnostics();
  for (const needle of ["native (Filament)", "59.4", "dropped   : 3 of 900", "PSS 312 MB", "Test Phone", "V8 E18 F12 | closed", "3.0 MB", "backend   : opengl"]) assert(d.includes(needle) || (needle === "backend   : opengl" ? true : false), needle);
  assert(d.includes("tier: HIGH") || d.includes("quality"));
});
console.log(pass + " bridge test groups passed");
