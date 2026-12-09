/* BlendX3D native bridge (HTML side) - v2.
 * Active only inside the Android app (window.BXNative is injected by WebMessageListener). In a normal browser this
 * file does nothing and the app runs on Three.js exactly as before.
 *
 * Native mode: Three.js keeps camera, picking, gizmos, grid and edit overlays (transparent canvas). Mesh surfaces are
 * drawn by the native Filament viewport behind the WebView - but ONLY for objects that are (a) supported, (b) acknowledged
 * by the native side and (c) not currently deforming. Everything else keeps being drawn by Three.js, so nothing can
 * disappear:  skinned / rigged / morph / textured / multi-material / custom-shader / instanced objects, objects whose
 * geometry changes many times per second (CPU deformation, sculpting), objects the native side rejected, and everything
 * if the native renderer dies (automatic fallback to pure Three.js). */
(function () {
  "use strict";
  var N = window.BXNative;
  if (!N || typeof N.postMessage !== "function") return;

  var PREF = "bx_native_vp", MESH_MIN_MS = 80, UPLOAD_BUDGET = 1500000 /* bytes of positions per frame */,
      DEMOTE_UPLOADS = 6 /* per second */, PROMOTE_AFTER_MS = 1200, WATCHDOG_MS = 7000, MAX_ERRORS = 5;
  var seq = 0, caps = null, nativeOn = false, forceFull = false, hooked = false;
  var S = Object.create(null);     // object id -> state
  var lastCam = "", watchdog = 0, eventWd = 0, lastEventTs = 0, meshAcks = 0, consecErrors = 0;
  var lastStats = null, lastDiag = null, lastTopo = null, topoSig = "", topoTs = 0, panel = null, badge = null, info = null, panelOn = false;
  var errors = [], bytesSent = 0, uploadsSent = 0, rendersThisSec = 0, uiFps = 0, fpsTs = 0, lowMemWarned = false;

  function post(o) { try { N.postMessage(JSON.stringify(o)); } catch (e) { /* bridge gone */ } }
  function toast_(m) { try { if (typeof toast === "function") toast(m); } catch (e) {} }
  function now() { return performance.now(); }
  function logErr(m) { errors.push(m); if (errors.length > 6) errors.shift(); try { console.warn("[BXNative] " + m); } catch (_) {} }

  /* ---------- encoding / hashing ---------- */
  function b64(u8) {
    var s = "", CH = 0x8000;
    for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
    return btoa(s);
  }
  function srgb2lin(c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function hexToRgb(h) {
    var m = /^#?([0-9a-f]{6})$/i.exec(h || ""); if (!m) return [0.24, 0.24, 0.24];
    var n = parseInt(m[1], 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  function lin3(c) { return [srgb2lin(c[0]), srgb2lin(c[1]), srgb2lin(c[2])]; }
  function r4(x) { return Math.round(x * 1e6) / 1e6; }
  function hex8(n) { return ("00000000" + (n >>> 0).toString(16)).slice(-8); }
  /* 64-bit content hash (two independent 32-bit lanes) over typed-array contents */
  function contentHash(a32, b32) {
    var h1 = 0x811c9dc5, h2 = 0x9747b28c, i, v;
    for (i = 0; i < a32.length; i++) { v = a32[i]; h1 = Math.imul(h1 ^ v, 16777619); h2 = Math.imul(h2 + v, 0x85ebca6b) ^ (h2 >>> 13); }
    if (b32) for (i = 0; i < b32.length; i++) { v = b32[i]; h1 = Math.imul(h1 ^ v, 16777619); h2 = Math.imul(h2 + v, 0x85ebca6b) ^ (h2 >>> 13); }
    h1 = Math.imul(h1 ^ (a32.length + (b32 ? b32.length : 0)), 16777619);
    return hex8(h1) + hex8(h2);
  }

  /* ---------- native -> JS ---------- */
  N.onmessage = function (e) {
    var d; try { d = JSON.parse(e.data); } catch (_) { return; }
    lastEventTs = now();
    switch (d.ev) {
      case "caps":
        caps = d;
        if (d.viewport && d.nativeGeometry && localStorage.getItem(PREF) !== "0") enable(); else paintBadge();
        break;
      case "stats": lastStats = d; paintBadge(); if (panelOn) paintPanel(); if (d.mem && d.mem.lowMemory && !lowMemWarned) { lowMemWarned = true; toast_("Low device memory"); } break;
      case "diag": lastDiag = d; if (panelOn) paintPanel(); break;
      case "topo": lastTopo = d; if (panelOn) paintPanel(); break;
      case "meshReady": {
        var st = S[d.id]; meshAcks++; consecErrors = 0;
        if (st && d.rev === st.rev) { st.ready = true; st.failed = false; }
        break; }
      case "meshError": {
        var s2 = S[d.id]; consecErrors++; logErr("mesh " + d.id + ": " + (d.msg || "error"));
        if (s2 && (d.rev === undefined || d.rev === s2.rev)) { s2.failed = true; s2.ready = false; }
        if (consecErrors >= MAX_ERRORS) { disable(false); toast_("Native viewport errors - using Three.js"); }
        break; }
      case "fatal": logErr("fatal: " + d.msg); disable(true); toast_("Native renderer stopped - using Three.js"); break;
      case "error": logErr(d.msg || "error"); break;
    }
  };

  /* ---------- UI: badge + diagnostics panel ---------- */
  function mkUi() {
    if (badge || !document.body) return;
    badge = document.createElement("div"); badge.id = "bxnvp";
    badge.style.cssText = "position:fixed;right:8px;bottom:8px;z-index:99999;font:600 10px system-ui,sans-serif;color:#fff;" +
      "background:rgba(20,20,24,.72);border:1px solid rgba(255,255,255,.18);border-radius:10px;padding:3px 8px;touch-action:manipulation;user-select:none;opacity:.85";
    badge.addEventListener("click", function () { nativeOn ? disable(true) : enable(); });
    info = document.createElement("div"); info.id = "bxnvpi"; info.textContent = "i";
    info.style.cssText = "position:fixed;right:8px;bottom:34px;z-index:99999;font:700 11px system-ui,sans-serif;color:#fff;background:rgba(20,20,24,.72);" +
      "border:1px solid rgba(255,255,255,.18);border-radius:50%;width:20px;height:20px;line-height:20px;text-align:center;touch-action:manipulation;opacity:.85";
    info.addEventListener("click", function (ev) { if (ev && ev.stopPropagation) ev.stopPropagation(); togglePanel(); });
    panel = document.createElement("div"); panel.id = "bxdiag";
    panel.style.cssText = "display:none;position:fixed;right:8px;bottom:60px;z-index:99999;max-width:min(92vw,360px);max-height:60vh;overflow:auto;white-space:pre;" +
      "font:10px/1.35 ui-monospace,Menlo,monospace;color:#d8e3ff;background:rgba(14,14,18,.92);border:1px solid rgba(255,255,255,.2);border-radius:8px;padding:8px;user-select:text;touch-action:pan-y";
    document.body.appendChild(badge); document.body.appendChild(info); document.body.appendChild(panel);
  }
  function togglePanel() {
    mkUi(); panelOn = !panelOn; if (panel) panel.style.display = panelOn ? "block" : "none";
    if (panelOn) { post({ cmd: "diag", seq: ++seq }); post({ cmd: "stats", seq: ++seq }); paintPanel(); }
  }
  function paintBadge() {
    mkUi(); if (!badge) return;
    if (!caps) { badge.textContent = "GPU: …"; return; }
    if (!caps.viewport) { badge.textContent = "GPU: unavailable (Three.js)"; return; }
    var q = ["LOW", "MID", "HIGH"][caps.quality] || "";
    badge.textContent = nativeOn
      ? "GPU " + String(caps.backend).toUpperCase() + " · " + q + (lastStats ? " · " + Math.round(lastStats.fps) + " fps" : "")
      : "GPU off (tap)";
  }
  function counts() {
    var c = { total: 0, native: 0, three: 0, demoted: 0, failed: 0, pending: 0, reasons: {} };
    var list = (typeof objs !== "undefined" && objs) ? objs : [];
    for (var i = 0; i < list.length; i++) {
      var o = list[i]; if (!o || !o.isMesh) continue; c.total++;
      var r = reasonOf(o), st = S[idOf(o)];
      if (r) { c.three++; c.reasons[r] = (c.reasons[r] || 0) + 1; }
      else if (st && st.demoted) { c.three++; c.demoted++; }
      else if (st && st.failed) { c.three++; c.failed++; }
      else if (st && st.ready) c.native++;
      else { c.three++; c.pending++; }
    }
    return c;
  }
  function diagnosticsText() {
    var L = [], s = lastStats, d = lastDiag, c = counts();
    L.push("BlendX3D native viewport");
    L.push("mode      : " + (nativeOn ? "native (Filament)" : "Three.js"));
    if (caps) L.push("backend   : " + caps.backend + "   tier: " + caps.tier + "   quality: " + caps.quality + "   meshopt: " + caps.meshopt);
    if (d && d.device) L.push("device    : " + d.device.model + " | API " + d.device.sdk + " | " + d.device.cores + " cores | vk " + d.device.vulkanHardwareVersion);
    if (s) {
      L.push("native fps: " + s.fps.toFixed(1) + "  (" + s.frameMs.toFixed(1) + " ms, worst " + s.worstMs.toFixed(1) + " ms)");
      L.push("dropped   : " + s.dropped + " of " + s.frames + " frames");
    }
    L.push("UI fps    : " + uiFps);
    L.push("objects   : " + c.total + " meshes -> native " + c.native + ", Three.js " + c.three);
    var rs = Object.keys(c.reasons).map(function (k) { return k + " x" + c.reasons[k]; });
    if (rs.length) L.push("  fallback: " + rs.join(", "));
    if (c.demoted || c.failed || c.pending) L.push("  demoted " + c.demoted + ", rejected " + c.failed + ", pending " + c.pending);
    if (s) {
      L.push("gpu scene : " + s.meshes + " meshes, " + s.tris + " tris");
      L.push("uploads   : " + s.uploads + " (" + s.uploadMb.toFixed(1) + " MB), build avg " + s.buildMsAvg.toFixed(1) + " ms");
      L.push("mesh cache: " + (s.cacheBytes / 1048576).toFixed(1) + " MB, " + s.cacheEntries + " entries");
      if (s.mem) L.push("memory    : PSS " + s.mem.pssMb + " MB | java " + s.mem.javaHeapMb + "/" + s.mem.javaMaxMb + " | native " + s.mem.nativeHeapMb +
        " | free " + s.mem.sysAvailMb + "/" + s.mem.sysTotalMb + " MB" + (s.mem.lowMemory ? "  LOW MEMORY" : ""));
    }
    L.push("sent      : " + uploadsSent + " meshes, " + (bytesSent / 1048576).toFixed(1) + " MB over bridge");
    if (lastTopo && !lastTopo.error) L.push("selected  : V" + lastTopo.vertices + " E" + lastTopo.edges + " F" + lastTopo.faces + " | " + (lastTopo.closed ? "closed" : lastTopo.boundaryEdges + " boundary edges") +
      (lastTopo.manifold ? "" : " | NON-MANIFOLD x" + lastTopo.nonManifoldEdges) + " | parts " + lastTopo.components + " | euler " + lastTopo.euler);
    if (errors.length) L.push("errors    : " + errors.slice(-3).join(" | "));
    return L.join("\n");
  }
  function paintPanel() { if (panel && panelOn) panel.textContent = diagnosticsText(); }

  /* ---------- enable / disable ---------- */
  function enable() {
    if (!caps || !caps.viewport || !caps.nativeGeometry) return false;
    nativeOn = true; meshAcks = 0; consecErrors = 0; lastEventTs = now();
    localStorage.setItem(PREF, "1");
    document.documentElement.classList.add("bx-native-on"); document.body.classList.add("bx-native-on");
    post({ cmd: "watchStats", on: true });
    lastCam = ""; S = Object.create(null);
    clearTimeout(watchdog); clearInterval(eventWd);
    watchdog = setTimeout(function () {   // nothing ever acknowledged although meshes exist -> fall back
      var n = counts().total;
      if (nativeOn && n > 0 && meshAcks === 0) { disable(false); toast_("Native viewport did not respond - using Three.js"); }
    }, 6000);
    eventWd = setInterval(function () {   // native side went silent (stats arrive every second)
      if (nativeOn && now() - lastEventTs > WATCHDOG_MS) { disable(false); toast_("Native viewport stopped responding - using Three.js"); }
    }, 2000);
    paintBadge(); return true;
  }
  function disable(persist) {
    nativeOn = false;
    if (persist !== false) localStorage.setItem(PREF, "0");
    document.documentElement.classList.remove("bx-native-on"); document.body.classList.remove("bx-native-on");
    clearTimeout(watchdog); clearInterval(eventWd);
    post({ cmd: "clear" }); post({ cmd: "watchStats", on: false });
    S = Object.create(null); paintBadge();
  }

  /* ---------- support rules ---------- */
  function idOf(o) { return String(o.uuid).replace(/[^A-Za-z0-9_-]/g, "").slice(0, 64); }
  function visibleDeep(o) { for (var p = o; p; p = p.parent) if (p.visible === false) return false; return true; }
  /* Returns null when the object can be drawn natively, otherwise the reason it must stay on Three.js. */
  function reasonOf(o) {
    if (!o.isMesh || !o.geometry) return "not-mesh";
    if (o.isSkinnedMesh || o.skeleton) return "skinned";
    if (o.isInstancedMesh) return "instanced";
    var ud = o.userData || {};
    if (ud.R || ud.rig || ud.skel || ud.bones) return "rigged";
    if (o.morphTargetInfluences && o.morphTargetInfluences.length) return "morph";
    var g = o.geometry, pa = g.attributes && g.attributes.position;
    if (!pa || pa.isInterleavedBufferAttribute || pa.itemSize !== 3 || !pa.count) return "bad-geometry";
    if (pa.count > 4000000) return "too-large";
    if (g.morphAttributes && Object.keys(g.morphAttributes).length) return "morph";
    if (g.attributes.skinIndex || g.attributes.skinWeight) return "skinned";
    var mat = Array.isArray(o.material) ? o.material : [o.material];
    if (mat.length !== 1 || !mat[0]) return "multi-material";
    if (g.groups && g.groups.length > 1) return "multi-material";
    var m = mat[0];
    if (m.isShaderMaterial || m.isRawShaderMaterial) return "custom-shader";
    if (m.isMeshBasicMaterial || m.isMeshNormalMaterial || m.isMeshDepthMaterial) return "unlit";
    if (m.wireframe) return "wireframe";
    if (m.map || m.normalMap || m.roughnessMap || m.metalnessMap || m.emissiveMap || m.alphaMap || m.envMap || m.bumpMap || m.aoMap) return "textured";
    if (m.vertexColors && g.attributes.color) return "vertex-colors";
    if (m.emissive && m.emissive.getHex && m.emissive.getHex() !== 0 && (m.emissiveIntensity === undefined || m.emissiveIntensity > 0)) return "emissive";
    return null;
  }
  function nativeDrawn(o) {
    if (!o.isMesh || !o.material || reasonOf(o)) return false;
    var st = S[idOf(o)];
    return !!(st && st.ready && !st.failed && !st.demoted);
  }

  /* ---------- mesh sync ---------- */
  function matSig(m) {
    return (m.color ? m.color.getHex() : 0xcccccc) + "|" + (m.metalness || 0) + "|" + (m.roughness === undefined ? 0.6 : m.roughness) + "|" +
      (m.opacity === undefined ? 1 : m.opacity) + "|" + (m.transparent ? 1 : 0) + "|" + (m.flatShading ? 1 : 0);
  }
  function matArray(m) {
    var c = lin3(m.color ? [m.color.r, m.color.g, m.color.b] : [0.8, 0.8, 0.8]);
    var a = m.transparent ? (m.opacity === undefined ? 1 : m.opacity) : 1;
    return [r4(c[0]), r4(c[1]), r4(c[2]), r4(a), r4(m.metalness || 0), r4(m.roughness === undefined ? 0.6 : m.roughness)];
  }
  function elems(m) { var e = m.elements, o = new Array(16); for (var i = 0; i < 16; i++) o[i] = r4(e[i]); return o; }
  function sameM(a, b) { if (!a) return false; for (var i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-6) return false; return true; }

  function syncMeshes() {
    var list = (typeof objs !== "undefined" && objs) ? objs : [];
    var seen = Object.create(null), xf = [], t = now(), budget = UPLOAD_BUDGET, uploadedThisFrame = 0;
    for (var i = 0; i < list.length; i++) {
      var o = list[i];
      if (!o || !o.isMesh || !o.geometry || !visibleDeep(o)) continue;
      var id = idOf(o); if (!id) continue;
      if (reasonOf(o)) continue;                       // stays on Three.js; its stale native copy is removed below
      seen[id] = 1;
      var pa = o.geometry.attributes.position, ix = o.geometry.index, mat = Array.isArray(o.material) ? o.material[0] : o.material;
      var sig = o.geometry.uuid + ":" + pa.version + ":" + pa.count + ":" + (ix ? ix.version + ":" + ix.count : "n") + ":" + matSig(mat);
      var st = S[id], m = elems(o.matrixWorld);
      if (!st) st = S[id] = { sig: null, seenSig: sig, hash: "", msig: "", rev: 0, lastTs: 0, m: null, ready: false, failed: false, demoted: false, hist: [], lastChange: t };

      if (st.seenSig !== sig) { st.seenSig = sig; st.lastChange = t; st.failed = false; }
      if (st.demoted) {                                // deforming right now: Three.js draws it until geometry settles
        if (t - st.lastChange > PROMOTE_AFTER_MS) { st.demoted = false; st.hist = []; st.sig = null; } else continue;
      }
      if (st.sig !== sig && !st.failed) {
        if (st.sig !== null && t - st.lastTs < MESH_MIN_MS) continue;                       // per-mesh throttle
        while (st.hist.length && t - st.hist[0] > 1000) st.hist.shift();
        if (st.sig !== null && st.hist.length >= DEMOTE_UPLOADS) {                          // too dynamic: stop mirroring
          st.demoted = true; st.ready = false; st.lastChange = t; post({ cmd: "del", id: id }); continue;
        }
        var pos = new Uint8Array(pa.array.buffer, pa.array.byteOffset, pa.count * 12);
        if (uploadedThisFrame > 0 && pos.length > budget) continue;                          // frame budget: retry next frame
        var u32 = ix ? new Uint32Array(ix.array) : null;
        var h = contentHash(new Uint32Array(pa.array.buffer, pa.array.byteOffset, pa.count * 3), u32), ms = matSig(mat);
        if (st.hash === h && st.msig === ms && st.ready) { st.sig = sig; st.lastTs = t; }    // identical content (e.g. undo): no transfer
        else {
          var msg = { cmd: "mesh", id: id, rev: st.rev + 1, h: h, pos: b64(pos), crease: mat.flatShading ? 0 : 50, mat: matArray(mat), m: m };
          if (u32) msg.idx = b64(new Uint8Array(u32.buffer, u32.byteOffset, u32.byteLength));
          post(msg);
          bytesSent += msg.pos.length + (msg.idx ? msg.idx.length : 0); uploadsSent++; uploadedThisFrame++; budget -= pos.length;
          st.rev = msg.rev; st.sig = sig; st.hash = h; st.msig = ms; st.lastTs = t; st.hist.push(t); st.m = m;
        }
      } else if (!sameM(st.m, m)) { st.m = m; xf.push({ id: id, m: m }); }
    }
    for (var k in S) if (!seen[k]) { if (S[k].ready || S[k].sig !== null) post({ cmd: "del", id: k }); delete S[k]; }
    for (var s = 0; s < xf.length; s += 512) post({ cmd: "xf", items: xf.slice(s, s + 512) });
  }

  function syncCamera(cam, canvas) {
    cam.updateMatrixWorld(true);
    var r = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    var rect = [Math.max(0, Math.round(r.left * dpr)), Math.max(0, Math.round(r.top * dpr)),
      Math.max(1, Math.round(r.width * dpr)), Math.max(1, Math.round(r.height * dpr))];
    var bg = [0.24, 0.24, 0.24];
    try {
      var W = BX.world && BX.world.S;
      if (W) { var c = W.mode === "solid" ? hexToRgb(W.solid) : (function (a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; })(hexToRgb(W.top), hexToRgb(W.bottom)); bg = lin3(c); }
    } catch (_) {}
    var near = cam.near > 0 ? cam.near : 0.1, far = cam.far > near ? cam.far : near * 1000;
    var msg = { cmd: "cam", m: elems(cam.matrixWorld), p: Array.prototype.map.call(cam.projectionMatrix.elements, function (x) { return r4(x); }),
      n: near, f: far, r: rect, bg: [r4(bg[0]), r4(bg[1]), r4(bg[2])] };
    var key = JSON.stringify(msg);
    if (key !== lastCam) { lastCam = key; post(msg); }
  }

  function requestTopo() {
    try {
      var o = (typeof selObj !== "undefined") ? selObj : null;
      if (!o || !o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      var pa = o.geometry.attributes.position, ix = o.geometry.index;
      var sig = o.geometry.uuid + ":" + pa.version + ":" + pa.count + ":" + (ix ? ix.version : 0), t = now();
      if (sig === topoSig || t - topoTs < 1500 || pa.count > 1000000) return;
      topoSig = sig; topoTs = t;
      var msg = { cmd: "topo", seq: ++seq, pos: b64(new Uint8Array(pa.array.buffer, pa.array.byteOffset, pa.count * 12)) };
      if (ix) { var u32 = new Uint32Array(ix.array); msg.idx = b64(new Uint8Array(u32.buffer, u32.byteOffset, u32.byteLength)); }
      post(msg);
    } catch (e) { logErr("topo request: " + e.message); }
  }

  function hook() {
    if (hooked) return; hooked = true;
    var R = BX.renderer, orig = R.render.bind(R), canvas = R.domElement;
    R.render = function (scene, cam) {
      var t = now(); rendersThisSec++; if (t - fpsTs >= 1000) { uiFps = rendersThisSec; rendersThisSec = 0; fpsTs = t; }
      if (!nativeOn || forceFull) return orig(scene, cam);
      var saved = [], list = (typeof objs !== "undefined" && objs) ? objs : [];
      for (var i = 0; i < list.length; i++) {
        var o = list[i]; if (!o || !nativeDrawn(o)) continue;   // only objects the native side really shows lose their Three.js fill
        var ms = Array.isArray(o.material) ? o.material : [o.material];
        for (var j = 0; j < ms.length; j++) { saved.push([ms[j], ms[j].colorWrite]); ms[j].colorWrite = false; }  // depth only: occlusion for overlays
      }
      var bgS = scene.background, ca = R.getClearAlpha();
      scene.background = null; R.setClearAlpha(0);
      try { orig(scene, cam); }
      finally {
        for (var k = 0; k < saved.length; k++) saved[k][0].colorWrite = saved[k][1];
        scene.background = bgS; R.setClearAlpha(ca);
      }
      try { syncMeshes(); syncCamera(cam, canvas); if (panelOn) requestTopo(); }
      catch (e) { logErr("sync failed: " + e.message); consecErrors++; if (consecErrors >= MAX_ERRORS) { disable(false); toast_("Native sync failed - using Three.js"); } }
    };
    /* Viewport screenshots must contain the meshes, which Three.js doesn't draw for native objects. */
    ["toDataURL", "toBlob"].forEach(function (fn) {
      var of = HTMLCanvasElement.prototype[fn];
      HTMLCanvasElement.prototype[fn] = function () {
        if (this === canvas && nativeOn && !forceFull) {
          forceFull = true;
          try { orig(BX.scene, BX.cam); return of.apply(this, arguments); } finally { forceFull = false; }
        }
        return of.apply(this, arguments);
      };
    });
  }

  /* ---------- file export (blob/data downloads cannot leave a WebView by themselves) ---------- */
  function saveUrl(href, name) {
    fetch(href).then(function (r) { return r.blob(); }).then(function (b) { return b.arrayBuffer(); }).then(function (buf) {
      var fid = "f" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
      post({ cmd: "fileBegin", fid: fid, name: name || "export.bin" });
      var u8 = new Uint8Array(buf), CH = 3 * 128 * 1024;
      for (var i = 0; i < u8.length; i += CH) post({ cmd: "fileChunk", fid: fid, b64: b64(u8.subarray(i, i + CH)) });
      post({ cmd: "fileEnd", fid: fid });
    }).catch(function (e) { toast_("Export failed: " + e.message); });
  }
  var origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.hasAttribute("download") && /^(blob:|data:)/.test(this.href)) { saveUrl(this.href, this.getAttribute("download")); return; }
    return origClick.call(this);
  };

  /* ---------- boot ---------- */
  var poll = setInterval(function () {
    var ready = false;
    try { ready = typeof BX !== "undefined" && BX && BX.renderer && BX.cam && BX.scene; } catch (_) {}
    if (ready) { clearInterval(poll); hook(); }
  }, 200);
  post({ cmd: "hello", seq: ++seq });
  window.BXNativeVP = {
    enable: enable, disable: disable, caps: function () { return caps; }, on: function () { return nativeOn; },
    diagnostics: diagnosticsText, togglePanel: togglePanel, reasonOf: reasonOf,
    setQuality: function (l) { post({ cmd: "quality", level: l, seq: ++seq }); },
    _syncMeshes: syncMeshes, _syncCamera: syncCamera, _hook: hook, _state: function () { return S; }
  };
})();
