#!/usr/bin/env node
/* BlendX3D MCP server - zero dependencies (Node 18+).
 *  - Browser bridge for the BlendX3D app (AI / MCP panel): /bridge/poll, /bridge/result
 *  - MCP over HTTP:  POST http://127.0.0.1:3333/mcp      (Claude, ChatGPT connectors, Cursor, ...)
 *  - MCP over stdio: node blendx3d-mcp.mjs --stdio        (Claude Desktop, Claude Code, Cursor)
 *  Env: PORT (3333)  HOST (0.0.0.0)  BX_TOKEN (optional shared secret)  BX_OUT (exports folder)
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

const PORT = +process.env.PORT || 3333, HOST = process.env.HOST || "0.0.0.0";
const TOKEN = process.env.BX_TOKEN || "";
const OUT = process.env.BX_OUT || path.resolve("blendx3d-exports");
const STDIO = process.argv.includes("--stdio");
const log = (...a) => console.error("[blendx3d]", ...a);

/* ---------------- schema helpers ---------------- */
const N = (d) => ({ type: "number", description: d });
const S = (d, extra = {}) => ({ type: "string", description: d, ...extra });
const B = (d) => ({ type: "boolean", description: d });
const V3 = (d) => ({ type: "array", items: { type: "number" }, minItems: 3, maxItems: 3, description: d });
const ARR = (d, items = {}) => ({ type: "array", items, description: d });
const O = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: true });

const XFORM = {
  position: V3("[x,y,z] meters, Z is up"),
  rotation_deg: V3("[x,y,z] rotation in degrees"),
  scale: V3("[x,y,z] scale"),
};
const MAT = {
  color: S("hex colour like #ff8800"),
  roughness: N("0..1"), metalness: N("0..1"),
  emissive: S("emissive hex colour"), emissive_intensity: N("emissive strength"),
  opacity: N("0..1 (below 1 makes it transparent)"),
  wireframe: B("wireframe display"), flat_shading: B("flat shaded"), double_sided: B("render both sides"),
};
const KEY = {
  frame: N("frame number"), ...XFORM,
  interpolation: S("Smooth | Linear | Constant | Ease In | Ease Out | Bounce | Elastic"),
};
const PRIMS = ["Cube", "UV Sphere", "Icosphere", "Cylinder", "Cone", "Torus", "Plane", "Circle", "Grid", "Monkey", "Capsule", "Hemisphere", "Pyramid", "Wedge", "Tetrahedron", "Octahedron", "Dodecahedron", "Torus Knot", "Pipe", "Spring", "Star", "Arrow", "Gear"];

/* ---------------- tools ---------------- */
const TOOLS = [
  ["get_scene", "List every object (name, type, position, rotation, scale, colour...). Coordinates are Z-up, metres, degrees. Call this first.", O({})],
  ["get_state", "Current frame, frame range, fps, playing state, selection and animated objects.", O({})],
  ["add_object", "Add a primitive mesh. type is one of: " + PRIMS.join(", ") + ".", O({ type: S("primitive type", { enum: PRIMS }), name: S("object name"), ...XFORM, ...MAT }, ["type"])],
  ["update_object", "Move / rotate / scale / recolour / rename an object by name.", O({ name: S("existing object name"), new_name: S("rename to"), visible: B("show or hide"), surface: S("surface texture preset"), ...XFORM, ...MAT }, ["name"])],
  ["delete_object", "Delete an object by name.", O({ name: S("object name") }, ["name"])],
  ["duplicate_object", "Duplicate a mesh object. Extra transform/colour args apply to the copy.", O({ name: S("object to copy"), new_name: S("name of the copy"), ...XFORM, ...MAT }, ["name"])],
  ["select_object", "Select an object by name.", O({ name: S("object name") }, ["name"])],
  ["clear_scene", "Delete every mesh in the scene.", O({})],
  ["undo", "Undo the last editor action.", O({})],
  ["redo", "Redo.", O({})],
  ["build_scene", "BUILD MANY THINGS AT ONCE. objects[] items are add_object args, or create_custom_mesh (vertices+faces), create_lathe (profile), create_extrude (outline), create_tube (path) or add_light (light:true,type) args. Set clear:true to wipe first. Prefer this for models made of many parts.", O({ clear: B("clear the scene first"), objects: ARR("parts to create", { type: "object" }) }, ["objects"])],
  ["create_custom_mesh", "Create ANY mesh from raw geometry. vertices=[[x,y,z],...] (Z-up metres), faces=[[i,j,k,...],...] counter-clockwise seen from outside; polygons are triangulated automatically. flat_shading:false for smooth normals.", O({ name: S("name"), vertices: ARR("vertex positions", V3("vertex")), faces: ARR("vertex index lists (3+ each)", { type: "array", items: { type: "integer" } }), flat_shading: B("false = smooth shading"), ...XFORM, ...MAT }, ["vertices", "faces"])],
  ["create_lathe", "Revolve a profile around the vertical axis (vases, bottles, wheels, chess pieces, columns). profile=[[radius,height],...].", O({ name: S("name"), profile: ARR("[radius,height] points", ARR("point", { type: "number" })), segments: N("sides, default 32"), ...XFORM, ...MAT }, ["profile"])],
  ["create_extrude", "Extrude a 2D outline [[x,y],...] upward by depth (walls, logos, letters, gears, signs). bevel rounds the edges.", O({ name: S("name"), outline: ARR("2D polygon points", ARR("point", { type: "number" })), depth: N("height, default 1"), bevel: N("bevel size"), ...XFORM, ...MAT }, ["outline"])],
  ["create_tube", "Smooth tube / pipe / rope / tail along a path of 3D points [[x,y,z],...].", O({ name: S("name"), path: ARR("3D path points", V3("point")), radius: N("tube radius"), sides: N("sides around the tube"), segments: N("segments along the path"), closed: B("close the loop"), ...XFORM, ...MAT }, ["path"])],
  ["create_terrain", "Generate a terrain / hills / ground grid. Optionally pass heights as a 2D array.", O({ name: S("name"), width: N("size X"), depth: N("size Y"), rows: N("rows"), cols: N("columns"), amplitude: N("hill height"), frequency: N("hill frequency"), seed: N("variation"), heights: ARR("optional rows x cols height matrix", { type: "array" }), ...XFORM, ...MAT })],
  ["set_material", "Set colour, roughness, metalness, emissive glow, opacity of a mesh.", O({ name: S("object name"), ...MAT }, ["name"])],
  ["set_parent", "Parent an object to another (it keeps its world position). parent:null unparents. Use for rigs and groups.", O({ name: S("child"), parent: S("parent name or null") }, ["name"])],
  ["add_light", "Add a light: point, spot, directional or hemisphere.", O({ type: S("point|spot|directional|hemisphere"), name: S("name"), color: S("hex"), intensity: N("strength"), distance: N("range (0 = infinite)"), angle_deg: N("spot angle"), target: V3("aim point for spot/directional"), position: V3("[x,y,z]") })],
  ["set_light", "Change a light's colour, intensity, range, angle, target or position.", O({ name: S("light name"), color: S("hex"), intensity: N("strength"), distance: N("range"), angle_deg: N("spot angle"), target: V3("aim point"), position: V3("[x,y,z]") }, ["name"])],
  ["set_world", "Set the background / environment: background hex colour, mode (solid|gradient), top/bottom colours, grid, axes, ambient, key, studio light levels.", O({ background: S("solid background hex"), mode: S("solid | gradient"), top: S("gradient top hex"), bottom: S("gradient bottom hex"), grid: B("show grid"), axes: B("show axes"), ambient: N("ambient light"), key: N("key light"), studio: N("studio light") })],
  ["set_camera", "Orbit camera: target [x,y,z], distance, azimuth_deg, polar_deg.", O({ target: V3("look-at point"), distance: N("distance"), azimuth_deg: N("horizontal angle"), polar_deg: N("vertical angle (0 = top, 90 = side)") })],
  ["set_view", "Snap the camera to front, back, left, right, top or bottom.", O({ view: S("front|back|left|right|top|bottom") }, ["view"])],
  ["frame_selected", "Frame the selected object in the viewport.", O({})],
  ["screenshot", "Take a PNG screenshot of the viewport so you can SEE the result and fix problems.", O({ max_width: N("pixel width, default 800") })],
  ["render_frame", "Jump to an animation frame and take a screenshot of it.", O({ frame: N("frame number"), max_width: N("pixel width") })],
  ["set_keyframe", "Insert one keyframe on an object at a frame with a given transform.", O({ name: S("object"), ...KEY }, ["name", "frame"])],
  ["animate", "ANIMATE AN OBJECT: keys=[{frame, position?, rotation_deg?, scale?, interpolation?},...]. Use for spins, bounces, walks, camera-style moves.", O({ name: S("object"), interpolation: S("default interpolation"), keys: ARR("keyframes", O(KEY, ["frame"])) }, ["name", "keys"])],
  ["animate_many", "Animate several objects at once: tracks=[{name, keys:[...]},...]. Best for characters and multi-part animation.", O({ interpolation: S("default interpolation"), tracks: ARR("one per object", O({ name: S("object"), keys: ARR("keyframes", O(KEY, ["frame"])) }, ["name", "keys"])) }, ["tracks"])],
  ["delete_keyframes", "Delete one keyframe (name+frame), all keys of an object (name) or all animation (no args).", O({ name: S("object"), frame: N("frame") })],
  ["get_animation", "Read back keyframes of one object or all objects.", O({ name: S("optional object") })],
  ["set_frame", "Move the timeline to a frame.", O({ frame: N("frame number") }, ["frame"])],
  ["set_frame_range", "Set timeline start, end and fps.", O({ start: N("first frame"), end: N("last frame"), fps: N("frames per second") })],
  ["play_animation", "Play or stop the animation in the editor (play:false stops).", O({ play: B("true to play, false to stop"), loop: B("loop, default true"), speed: N("speed multiplier") })],
  ["create_humanoid", "Auto-rig a mesh as a humanoid with bones (uses the Studio rig tools).", O({ name: S("mesh name (default selected)") })],
  ["import_model", "Import a model file (obj, stl, ply, dae, fbx, glb, gltf) from base64 data.", O({ filename: S("file name with extension"), base64: S("file contents, base64") }, ["filename", "base64"])],
  ["export_model", "Export the scene. Saved to the server's export folder and the path is returned. format: glb, gltf, obj, stl, ply, fbx.", O({ format: S("glb|gltf|obj|stl|ply|fbx"), selection_only: B("only selected"), filename: S("base name") })],
  ["save_project", "Trigger a project save (.json) download in the editor.", O({})],
  ["batch", "Run several editor commands in one call: commands=[{cmd,args},...]. Faster than many separate calls.", O({ stop_on_error: B("stop at first error"), commands: ARR("commands", O({ cmd: S("command name"), args: { type: "object" } }, ["cmd"])) }, ["commands"])],
  ["run_js", "FULL ACCESS: run JavaScript inside the editor (async OK, use return to get data back). Globals: THREE, BX (BX.scene, BX.cam, BX.renderer), objs (all objects), selObj, ANIM, ANI, mk(prim,name), addObj(o), select(o), PRIMS, api (all commands). Coordinates in raw code are three.js Y-up (x, y=up, z). Use when no other tool fits: procedural generation, loops, custom geometry, bones, physics.", O({ code: S("JavaScript source") }, ["code"])],
  ["call_port", "Call an editor module function directly, e.g. port:'BXPorts', fn:'geo'. Errors list what is available.", O({ port: S("window object name"), fn: S("function name"), args: ARR("arguments") }, ["port", "fn"])],
  ["list_commands", "List every command the connected editor understands.", O({})],
];
const TOOL_MAP = new Map(TOOLS.map((t) => [t[0], t]));
const toolList = () => TOOLS.map(([name, description, inputSchema]) => ({ name, description, inputSchema }));

/* ---------------- browser bridge ---------------- */
const queue = [];              // jobs waiting for the browser
const waiting = [];            // browser polls waiting for a job
const pending = new Map();     // id -> {resolve,reject,timer}
let lastSeen = 0;

function dispatch() {
  while (queue.length && waiting.length) {
    const res = waiting.shift();
    if (res.writableEnded) continue;
    const job = queue.shift();
    res.writeHead(200, { "content-type": "application/json", ...cors() });
    res.end(JSON.stringify(job));
  }
}
function callEditor(cmd, args = {}, timeoutMs = 90000) {
  return new Promise((resolve, reject) => {
    const id = randomUUID();
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(Date.now() - lastSeen > 40000
        ? "The BlendX3D editor is not connected. Open BlendX3D, tap the plug icon (AI / MCP) and press Connect."
        : "The editor did not answer in time (is the tab in the foreground?)"));
    }, timeoutMs);
    pending.set(id, { resolve, reject, timer });
    queue.push({ id, cmd, args });
    dispatch();
  });
}

const cors = () => ({
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type, x-token, authorization, mcp-session-id, mcp-protocol-version",
  "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
  "access-control-allow-private-network": "true",
  "access-control-expose-headers": "mcp-session-id",
});

/* ---------------- MCP core ---------------- */
async function runTool(name, args) {
  if (!TOOL_MAP.has(name)) throw new Error("Unknown tool " + name);
  const slow = name === "export_model" || name === "batch" || name === "build_scene" || name === "animate_many" || name === "run_js";
  const r = await callEditor(name, args || {}, slow ? 180000 : 90000);
  if (name === "screenshot" || name === "render_frame") {
    return { content: [{ type: "image", data: r.png_base64, mimeType: "image/png" }, { type: "text", text: `Viewport ${r.width}x${r.height}` }] };
  }
  if (name === "export_model") {
    fs.mkdirSync(OUT, { recursive: true });
    const file = path.join(OUT, r.name);
    fs.writeFileSync(file, Buffer.from(r.base64, "base64"));
    return { content: [{ type: "text", text: JSON.stringify({ saved: file, bytes: r.size }) }] };
  }
  return { content: [{ type: "text", text: JSON.stringify(r) }] };
}

async function handleRpc(msg) {
  const { id, method, params } = msg;
  const ok = (result) => ({ jsonrpc: "2.0", id, result });
  const bad = (code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });
  try {
    switch (method) {
      case "initialize":
        return ok({
          protocolVersion: (params && params.protocolVersion) || "2025-03-26",
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "blendx3d", version: "2.0.0" },
          instructions: "Controls the BlendX3D 3D editor. Coordinates are Z-up, metres, rotations in degrees. Workflow: get_scene, then build_scene / animate_many, then screenshot to check your work and fix it. Use run_js for anything the tools do not cover.",
        });
      case "ping": return ok({});
      case "tools/list": return ok({ tools: toolList() });
      case "tools/call": {
        try { return ok(await runTool(params.name, params.arguments)); }
        catch (e) { return ok({ isError: true, content: [{ type: "text", text: String(e.message || e) }] }); }
      }
      case "resources/list": return ok({ resources: [] });
      case "prompts/list": return ok({ prompts: [] });
      default:
        if (id === undefined) return null;            // notification
        return bad(-32601, "Method not found: " + method);
    }
  } catch (e) { return bad(-32603, String(e.message || e)); }
}

/* ---------------- HTTP ---------------- */
const readBody = (req) => new Promise((res, rej) => {
  const c = []; let n = 0;
  req.on("data", (d) => { n += d.length; if (n > 60e6) { rej(new Error("too large")); req.destroy(); } else c.push(d); });
  req.on("end", () => res(Buffer.concat(c).toString("utf8"))); req.on("error", rej);
});
const authOk = (req, url) => {
  if (!TOKEN) return true;
  const h = req.headers["x-token"] || (req.headers.authorization || "").replace(/^Bearer\s+/i, "") || url.searchParams.get("token");
  return h === TOKEN;
};
const send = (res, code, body, type = "application/json") => { res.writeHead(code, { "content-type": type, ...cors() }); res.end(typeof body === "string" ? body : JSON.stringify(body)); };

if (!STDIO) {
  http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    try {
      if (req.method === "OPTIONS") { res.writeHead(204, cors()); return res.end(); }
      if (url.pathname === "/" || url.pathname === "/health") {
        return send(res, 200, { name: "blendx3d-mcp", editor_connected: Date.now() - lastSeen < 40000, tools: TOOLS.length });
      }
      if (url.pathname === "/bridge/poll") {
        if (!authOk(req, url)) return send(res, 401, { error: "bad token" });
        lastSeen = Date.now();
        if (queue.length) { const job = queue.shift(); return send(res, 200, job); }
        waiting.push(res);
        const t = setTimeout(() => { const i = waiting.indexOf(res); if (i >= 0) waiting.splice(i, 1); if (!res.writableEnded) { res.writeHead(204, cors()); res.end(); } }, 25000);
        res.on("close", () => { clearTimeout(t); const i = waiting.indexOf(res); if (i >= 0) waiting.splice(i, 1); });
        return;
      }
      if (url.pathname === "/bridge/result" && req.method === "POST") {
        if (!authOk(req, url)) return send(res, 401, { error: "bad token" });
        lastSeen = Date.now();
        const m = JSON.parse(await readBody(req)), p = pending.get(m.id);
        if (p) { clearTimeout(p.timer); pending.delete(m.id); m.ok ? p.resolve(m.result) : p.reject(new Error(m.error || "editor error")); }
        return send(res, 200, { ok: true });
      }
      if (url.pathname === "/mcp") {
        if (!authOk(req, url)) return send(res, 401, { error: "bad token" });
        if (req.method === "GET") { res.writeHead(405, { allow: "POST", ...cors() }); return res.end(); }
        if (req.method === "DELETE") { res.writeHead(200, cors()); return res.end(); }
        const body = JSON.parse(await readBody(req) || "null");
        const batch = Array.isArray(body);
        const outs = (await Promise.all((batch ? body : [body]).map(handleRpc))).filter(Boolean);
        if (!outs.length) { res.writeHead(202, cors()); return res.end(); }
        return send(res, 200, batch ? outs : outs[0]);
      }
      send(res, 404, { error: "not found" });
    } catch (e) { send(res, 500, { error: String(e.message || e) }); }
  }).listen(PORT, HOST, () => {
    log(`ready on http://127.0.0.1:${PORT}`);
    log(`  MCP endpoint : http://127.0.0.1:${PORT}/mcp${TOKEN ? "  (token required)" : ""}`);
    log(`  Editor       : open BlendX3D -> plug icon -> Auto-detect -> Connect`);
    log(`  ${TOOLS.length} tools loaded. Exports go to ${OUT}`);
  });
} else {
  /* stdio MCP + a small bridge port so the browser can still connect */
  const bridge = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    try {
      if (req.method === "OPTIONS") { res.writeHead(204, cors()); return res.end(); }
      if (url.pathname === "/") return send(res, 200, { name: "blendx3d-bridge" });
      if (!authOk(req, url)) return send(res, 401, { error: "bad token" });
      if (url.pathname === "/bridge/poll") {
        lastSeen = Date.now();
        if (queue.length) return send(res, 200, queue.shift());
        waiting.push(res);
        const t = setTimeout(() => { const i = waiting.indexOf(res); if (i >= 0) waiting.splice(i, 1); if (!res.writableEnded) { res.writeHead(204, cors()); res.end(); } }, 25000);
        res.on("close", () => clearTimeout(t)); return;
      }
      if (url.pathname === "/bridge/result") {
        lastSeen = Date.now();
        const m = JSON.parse(await readBody(req)), p = pending.get(m.id);
        if (p) { clearTimeout(p.timer); pending.delete(m.id); m.ok ? p.resolve(m.result) : p.reject(new Error(m.error)); }
        return send(res, 200, { ok: true });
      }
      send(res, 404, {});
    } catch (e) { send(res, 500, { error: String(e) }); }
  });
  bridge.listen(PORT, HOST, () => log(`bridge on http://127.0.0.1:${PORT} (stdio MCP active)`));
  let buf = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", async (d) => {
    buf += d; let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      try {
        const msg = JSON.parse(line);
        const outs = Array.isArray(msg) ? (await Promise.all(msg.map(handleRpc))).filter(Boolean) : [await handleRpc(msg)].filter(Boolean);
        outs.forEach((o) => process.stdout.write(JSON.stringify(o) + "\n"));
      } catch (e) { process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: String(e) } }) + "\n"); }
    }
  });
}
