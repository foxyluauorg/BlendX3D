# BlendX3D modular source
Extracted from the upgraded HTML without changing existing script bodies. Classic scripts intentionally retain shared global scope and synchronous order.

## Run
`npm run start` (Python 3 needed), then visit http://localhost:8080. Three.js remains CDN-loaded; internet required.

## Android
Install Node 20+, Android Studio and its SDK, then `npm install`, `npm run android:add`, `npm run android:sync`, `npx cap open android`. Package ID com.blendx3d.app is provisional.

## Validation
48 JS files and 29 stylesheets extracted. Exact source reconstruction verified. Node syntax failures: 0. No browser or Android runtime test; no APK built. CSS link conversion may affect code that assumes inline style elements.

## Next
Separate shared state and mesh engine APIs, test imported geometry and UVs, then animation. Blender C++ has not been integrated.

## Phase 2: polygon kernel
`www/js/49-polygon-editor.js` exposes `BXPolygonEditor`, an independent JavaScript polygon editing kernel with selection sets, face extrusion, edge splitting, face deletion/fill and undo/redo. Run `node tests/polygon.cjs` for kernel tests. This is not yet connected to the viewport editing controls or project serialization. Geometry conversion currently does not preserve UVs, material groups or custom normals; do not use it to overwrite imported assets. No Blender source code is copied into this module.

## Phase 3
Studio Mesh panel now routes polygon extrude, split, delete, fill and local undo/redo through the polygon kernel. Explicit loops are retained while triangle connectivity remains unchanged. Rigged, textured and multi-material meshes are excluded. Legacy operations can invalidate polygon history. Browser/Android integration is not runtime-tested. UV and normal preservation and project serialization remain incomplete.

## Phase 4
Added centroid-based inset, merge to center, vertex-to-vertex face cut and shared edge dissolve. Integrated in Studio polygon panel. Textured and rigged meshes remain unsupported by these tools. No Android runtime testing.

## Phase 5
Added two-boundary-edge bridge and midpoint quad-strip loop cut, with undo/redo and Studio buttons. Textured and rigged meshes remain excluded. No Android runtime test.

## Phase 7
Studio skeletal keys now belong to each rig in memory rather than a shared map. IK chain length is adjustable, target starts at the posed tip, weight painting updates the pose, and rig import validates hierarchy and quaternion data. Deleting a bone adjusts current skeletal keys and invalidates saved actions. Replacing a rig clears incompatible actions. No Android runtime test; skeletal project persistence is not implemented in this phase. Existing rigging uses CPU deformation, not Blender's native engine.

## Phase 8
Studio sculpt: local XYZ symmetry for non-Grab brushes, Flatten and Pinch, 12-stroke undo/redo (invalidated on topology change), mobile subdivision guard. Existing sculpt mesh conversion still has attribute limitations. No dynamic topology, remeshing or retopology added. Browser/Android runtime not tested.

## Phase 9
Added metallic, AO and displacement texture slots, color-space handling, AO UV2 setup, UV wire preview and UV replacement confirmation. Browser runtime, texture persistence and node editor remain untested or unfinished.

## Phase 10
Shader Nodes under Add: movable cards, tap-to-connect sockets, RGB/Value/Mix/Math/Image/PBR/Output, live material updates and standalone JSON graph save/load. No visual connection wires or GLSL compiler; project persistence and Android runtime unverified.

## Phase 11
Render Settings now has explicit dimensions, PNG/JPEG, JPEG quality, exposure, tone mapping and optional grid hiding. Renderer state is restored after capture; temporary mask materials and download URLs are released. Sampling runs synchronously to avoid viewport interference, so large renders may temporarily freeze the UI. Existing depth of field, shadow controls and denoise are retained. No native Cycles/EEVEE, HDR import or animation export added. Browser/Android runtime not tested.

## Phase 12
Project transform validation, 64 MiB mobile import limits, finite mesh position validation, autosave retry and IndexedDB connection cleanup. Existing formats retained; FBX and full imported asset persistence remain unsupported. Browser runtime untested.

## Phase 13
Run `npm install`, `npm run prepare:web`, then `npm start`. Three.js is copied locally during preparation; optional remote services and fonts may still require internet. Viewport quality selector caps pixel ratio and persists the choice. GitHub Actions builds a debug APK on main or manual dispatch. Android build and device testing are not verified. Capacitor 7 requires Android 6+ and a compatible WebView; 32-bit compatibility is not tested. No native Blender engine is included.

## Phase 14: Android system access
Use System access in the viewport to open Android's all-files settings or request optional permissions. All-files access requires Android 11+ and explicit approval; it does not expose other apps' private data. Existing web file pickers remain unchanged; a native arbitrary-path file API is not implemented. Camera/microphone/notification requests are wired, but capture and render notifications are not implemented. Wake lock and foreground service are declared only; no service or wake lock lifecycle is implemented. Python execution requires a separate runtime. Google Play restricts all-files access. Build with npm run android:add and npm run android:sync. Native compilation and device testing pending.

## Phase 15
Workspace tabs route to existing Studio tools; UV and Texture Paint share Material. Added Rigging tab, quick panel/node/timeline controls, viewport focus mode and landscape dock width adjustment. Compositing and Python remain unavailable. Focus mode closes Studio to exit edit/sculpt safely. Browser and Android UI not runtime tested.

## Phase 16 — Native shared storage
Android 11+ with user-granted All Files Access: Files button opens shared storage, navigates folders, creates folders and opens validated project files. Existing download helper opens native destination picker for project/model/render outputs. Existing files are never overwritten. Native bridge transfers are limited to 16 MiB and listings to 2000 entries. Canonical path checks restrict access to shared storage; Android restrictions still apply. Model import remains through existing picker. Native compilation/device testing, SAF fallback, recent folders and background file transfers remain pending.

## Phase 17 — Python scripting
Scripting tab opens a worker-based Pyodide editor. npm install and npm run prepare:web are required to bundle the pinned runtime. Open/save .py, run/stop, stdout and a limited blendx3d API (objects, add, transform). Rotation uses radians. Scene commands require confirmation and are validated before application; application is not transactional. Only run trusted scripts: workers are not a security sandbox and may access network/storage APIs. No bpy compatibility, add-on lifecycle, native CPython, mesh editing or animation scripting yet. Runtime and Android ABI compatibility untested.

## Phase 18 — Physics stability
Existing rigid-body and cloth tools are retained. Rigid bodies now use a bounded 120 Hz fixed timestep, cancel pending animation callbacks on pause, stop on removed/reparented bodies, support X/Z wind acceleration, and correct sphere-inside-box contact direction. Sphere bounds use the largest dimension. A 128-body cap limits quadratic collision cost. Existing cloth simulation is unchanged. No baking, soft bodies, particles or timeline synchronization yet. Browser and Android runtime not tested.

## Phase 19
Extended the existing ordered modifier stack (Add → Modifier Stack) with local-X Array, adjacency Smooth, and normal Displace. Solidify now closes boundary edges. Added a conservative triangle budget and blocked textured/skinned/multi-material targets and legacy live copies. The stack still rebuilds triangle geometry with placeholder UVs; do not use for UV-sensitive meshes. Bevel, Boolean and Geometry Nodes are not implemented by this phase. Browser/Android runtime untested.

Phase 20: Geometry Nodes via Add menu. Cube, plane, transform, join, array and output; explicit generation and live updates after generation; JSON graph export. 64 nodes and 40,000 triangles per evaluated node. No graph import, UVs, or project persistence. Android runtime untested.

## Phase 21
Add → Compositor: last render or imported image, brightness, contrast, saturation, vignette, blur and approximate bloom, PNG export. Preview capped at 4 megapixels. No node graph or Android runtime validation.

## Phase 22
Add → Render Animation Frames: PNG sequence in TAR, frame range/step, resolution, progress and cancellation. Object transform keyframes evaluated directly. Limits: 120 frames, 2.07 MP, 16 MiB archive. Partial results can be saved. No video encoder, skeletal frame synchronization or Android runtime validation yet.

## Phase 23
Shape Keys menu: create position morphs from matching vertex-order meshes, adjust weights and keyframe them. Linear interpolation during playback and frame rendering. Limits: 16 targets, 100000 vertices; creation on skinned meshes and meshes with normal morphs blocked. Project persistence and browser/Android runtime unverified.

## Phase 24
Add → Animation Constraints: local copy location/rotation/scale, world-target lookAt, uniform XYZ limits (rotation radians), influence, enable, reorder and remove. Evaluated on timeline frame evaluation and sequence rendering. Session-only stacks, max 16 per object. No baking, persistence, continuous viewport evaluation or Android runtime verification. Copy constraints assume compatible parent coordinate systems. Dependency ordering and cycle rejection unit tested.

## Phase 25
Animation Clips (NLA) captures object keyframes into up to 32 clips per object, with timing, looping, speed and influence. Evaluated before constraints. In-memory only; original keyframes remain active. No skeletal clips or Android runtime validation.

## Phase 26
Transform baking and sampled world-space motion path preview via Add menu. Baking replaces selected object keys and disables its constraints and NLA clips. Maximum 600 samples. No skeletal baking or Follow Path. Browser/Android runtime untested.

## Phase 27
Interactive UV editor: checker grid, wireframe, point dragging, select all, rotate, scale, reset and apply/cancel. Max 100k UV coordinates. No seam unwrap or island packing; runtime untested.

## Phase 28
Add → Texture Canvas Paint: 512px base color canvas, soft brush, erase, fill, mirrored strokes, eight undo/redo snapshots, PNG export and apply to cloned material. No 3D raycast painting, layers or project persistence guarantee. Browser/Android untested.

## Phase 29
Studio sculpt mask brush (subtract erases), clear/invert mask and adjustable power falloff. Mask attenuates all deformation brushes including Grab; mask strokes are not undoable or visually shaded, and masks reset on geometry replacement. No dynamic topology or voxel remesh. Runtime Android testing pending.

## Phase 30
Mesh Topology Cleanup: exact or grid-based weld, duplicate/degenerate face removal, unused vertex cleanup and boundary/non-manifold diagnostics. Apply restricted to simple untextured meshes; removes UVs. No voxel remesh or dynamic topology. Browser/Android runtime untested.

## Phase 31
Solid voxel occupancy reconstruction, exposed voxel faces, 8–48 resolution. Closed simple untextured meshes only; blocky output, no smoothing or undo. Browser/Android untested.

## Phase 32
Indexed mesh surface smoothing with boundary preservation and optional shared-edge midpoint subdivision. Two-pass smoothing reduces shrinkage but does not guarantee volume preservation. Simple untextured meshes only; UVs removed on apply. No adaptive topology or Android runtime validation.

## Phase 33
Add → Simplify Mesh (Clusters): adjustable vertex clustering, averaged vertices, duplicate and degenerate triangle removal, compact indices and triangle-count confirmation. Destructive; UVs removed. Not quad retopology or topology-preserving decimation. Android runtime untested.

## Phase 34
Add → Project Mesh to Surface: destructive nearest triangle projection in world space, optional distance limit, preserves source topology and UV attributes. Static base geometry only; 1 million pair budget; no live modifier or Android runtime verification.

## Phase 35
Voxel Boolean Union, Difference and Intersection via Add > Boolean (Voxel Solid). Approximate blocky output, closed untextured static meshes only, 8–48 resolution, destructive source replacement, target retained, UVs removed. Empty results rejected. Android runtime untested.

## Phase 36
Array supports independent Y/Z offsets; Mirror X now has an axis selector (0=X,1=Y,2=Z). Failed modifier evaluations roll back parameter, visibility, removal and ordering changes. Existing limitations remain: untextured unrigged meshes, generated UVs are zeroed, no Android runtime verification. Boolean and bevel stack modifiers remain pending.

## 1.0.0-alpha.1 consolidated build
Retains phases 1–36. Add menu: Bézier tube mesh (control points entered as JSON, baked mesh), transform keyframe retiming, planar UV projection, scene statistics JSON export. No native engine integration or Android runtime validation. Existing limitations remain. npm test now runs every test suite.

## Major upgrade 2
Add menu: Lathe Profile Mesh, cylindrical/spherical UV projection, reverse transform keys, offset animated position, recalculate mesh normals, measure world bounds. UV projections use local origin and do not split seam vertices. Reverse operates on transform key values, not interpolation tangents or NLA. Lathe profile uses JSON radius/height pairs. Android/browser runtime not verified; no APK or native engine included.

## Alpha 3
Adds frame shifting, linear key reduction, face winding reversal, axis planar UV, static mesh origin centering and independent material cloning via Add. Destructive operations require confirmation where appropriate. No Android runtime validation.

## Alpha 4
Adds ping-pong and quantized transform keys, UV scaling and offset, local mesh size normalization, rotation/scale reset and flat shading toggle. Ping-pong duplicates key values, not interpolation tangents. Quantization rejects collisions. Geometry tools require static meshes. No Android runtime validation.

## Alpha 5
Add → Shape Animation Tracks: edit validated JSON tracks, key all shapes, delete current frame keys, and retime tracks with collision rejection. Existing shape-key interpolation retained. Tracks are limited to weights 0–1 and 20,000 keys. No new project persistence or Android runtime validation. npm test includes all test files.

## Alpha 6
Add → Shape Dope Sheet: touch-sized key buttons grouped by shape, select, set weight, move and delete keys with collision protection. This is a discrete key list, not a spatial timeline or curve editor. No persistence changes or Android runtime validation.

## Alpha 7
Shape Graph Editor: per-track linear, constant and smoothstep interpolation; curve preview and frame scrubbing. Interpolation and shape tracks are not verified to persist in project saves. No Android device or APK build test performed.

## Alpha 8
Shape target positions, weights, interpolation and animation tracks are included in standard project snapshots for supported static meshes. Validated codec round-trip with a mock geometry; real browser/Android project reopening remains untested. Skinned meshes, normal morphs and objects not supported by the existing snapshot restore are excluded. Android SDK unavailable; no APK built.

## Alpha 9 — Rig animation workflow
Add → Rig Animation Tools: insert/delete/preview pose keys, retime with collision checks, mirror X-axis poses using .L/.R bone names, reset pose, normalize and prune weights to four influences. Existing pose code now prepares incompatible geometry buffers and clamps interpolation before the first key. Rig project persistence, combined morph/rig deformation and Android UI remain unverified. No APK built: Android SDK/Gradle unavailable. Tests cover pure workflow functions, not viewport integration.

Alpha 10: custom studio rig snapshot persistence (mock round-trip tested; Android untested).

Alpha 11: indexed mesh connectivity inspection, consistent face winding repair and shared-edge subdivision. Restricted to simple untextured non-studio meshes; winding repair does not guarantee outward normals. Android untested.

## Alpha 12
Add > Extrude Triangle / Inset Triangle: indexed triangle editing by numeric face index. Simple untextured meshes only; UVs removed. No region extrusion or bevel.

Alpha 13: indexed multi-face extrusion with retained cap UVs; side UVs require manual unwrapping. Numeric face selection; Android build not verified.

### Alpha 14
Add menu: compact loose vertices, clean duplicate/degenerate triangles, reverse winding, boundary-preserving Laplacian smoothing. UVs retained; simple indexed meshes only. Browser/device integration not tested.

Alpha 15: bounded deterministic particle preview, viewport pixel budget and GPU counters. Preview only; no native engine or production renderer. Node tests cover numerical helpers, not browser integration.

## Alpha 16
Added local-axis mirrored mesh copies, whole-mesh normal inflation/deflation, and grid-based vertex welding preserving UV seams. Mirror does not weld the seam; grid weld is not a Euclidean distance merge. Simple indexed meshes only. Android UI and APK not tested.

### Alpha 17
Added destructive solidify shell and open boundary extrusion for simple indexed meshes. Existing UVs copied; side UVs need unwrapping. No self-intersection checks or device validation.

## Alpha 18
Adds convex planar boundary filling for simple indexed meshes. Existing UVs retained; cap UVs reuse boundary coordinates. Concave, nonplanar and branching boundaries rejected. Android integration not device-tested.

## Alpha 19
Planar hole filling now uses ear clipping for simple concave boundaries, with projected edge intersection rejection and reversed cap winding. Existing UVs retained. Nonplanar, branching and oversized loops remain unsupported; nested holes and cap overlap are not resolved. Node tests cover concave area, winding, UVs and crossing rejection. Android UI not tested.

## Alpha 19
Extends planar mesh hole filling to simple concave boundaries using ear clipping, with intersection rejection and translation-stable projected coordinates. Add → Fill Planar Mesh Holes. Preserves existing vertex positions and UVs; cap UVs reuse boundary coordinates. Limited to 512 vertices per loop; nonplanar, branching and intersecting loops rejected. Nested holes are not treated as polygon cutouts. No Android device or APK validation.

## Alpha 20
Add → Split Mesh Edge: split a specified indexed edge at an adjustable fraction, update both incident triangles, interpolate UVs. Numeric selection only; no bevel or viewport validation.

## Alpha 21
Adds proportional vertex translation, single-vertex edge slide and equal-count oriented boundary-loop bridging via Add menu. Numeric JSON inputs; simple indexed meshes only. No viewport or Android validation; no self-intersection checks. 41 Node test scripts passed.

## Alpha 22
Adds Poke Triangle Face and Flip Mesh Diagonal in Add menu. Preserves UV coordinates; diagonal flip restricted to consistently oriented convex planar triangle pairs. Numeric selection only; no bevel, quad architecture or Android validation. 42 Node test scripts passed.

### Alpha 23 — mobile quick tools
Adds an expandable touch-sized quick action panel (select, transforms, frame, undo/redo, cube, duplicate, delete, save). Viewport tap tracking rejects multi-touch, cancelled gestures, long presses and drags returning to their origin; pinch zoom guards zero distance. Tested gesture logic in Node, not on Android. Existing desktop controls retained. APK not built (SDK/Gradle unavailable).

### Alpha 24 — mobile studio access
Quick Tools now opens Mesh, Sculpt, Rig, Animation, Materials and Render panels directly. Coarse-pointer devices receive larger studio buttons and sliders. Studio edit taps use the existing multi-pointer gesture tracker. Shortcut dispatch tested with a mock DOM; real viewport and Android interaction remain unverified. APK not built.

## Alpha 25
Compact mobile timeline: frame slider, transport and selected-object transform key navigation. Mock UI tests only; Android runtime unverified.

### Alpha 26
Mobile timeline navigation now combines selected-object transform, shape and custom rig pose keyframes, deduplicates frames and indicates keyed frames. Navigation only; no new pose evaluation engine. Tested with simulated DOM; Android build/device testing pending.

### Alpha 27
Optional viewport focus mode hides desktop panels without changing project data. Exit using the focus button or Escape. Browser/device layout remains unverified.

### Alpha 28
Mobile view presets: six axis views, frame selected and reset view via Quick Tools area. Tested with simulated UI; Android device validation pending.

## Alpha 29 — Termux MCP bridge connection fix

BlendX3D **AI / MCP Connect** is an editor bridge, not a generic MCP client. The editor long-polls `GET /bridge/poll` and posts `POST /bridge/result`, while Claude and other MCP clients call `POST /mcp`. The repository's zero-dependency `server.js` implements both on one HTTP server. A generic MCP hello/status server exposing only `/mcp` cannot connect the Android editor even when its handshake succeeds.

### Setup on Termux (including 32-bit ARM)

```sh
pkg install -y git nodejs curl cloudflared openssl
git clone https://github.com/foxyluauorg/BlendX3D.git
cd BlendX3D
bash start-blendx3d-mcp.sh
```

The launcher starts `server.js` on local port **3333** and provides a temporary public HTTPS tunnel using Cloudflare HTTP/2. In **BlendX3D > AI / MCP Connect**, paste the printed **base tunnel URL** (without `/mcp`) and its **TOKEN**. Keep Termux running; a fresh tunnel URL is assigned on restart. Do not reuse an earlier `~/blendx3d-mcp/server.mjs` status-only process for the editor connection. It can remain on port 3000 but is not needed for BlendX3D.

The editor validates the `/health` signature during auto-detection and warns if the bridge path is missing rather than displaying a false connected state. Pasting a URL ending in `/mcp` is normalized to the base URL. An MCP client uses the **same base URL with `/mcp`**, and must supply the secret token in its requests. Third-party MCP client custom-connector authentication compatibility is separate from the editor bridge and may require OAuth or compatible authorization.

**Security:** the launcher creates a random shared token and requires it for bridge and MCP requests. Never publish the token or include it in screenshots. Cloudflare Quick Tunnels have no uptime guarantee. If you connect over HTTP directly to localhost on the same Android device, note Android WebView cleartext restrictions; HTTPS is the recommended fallback.

**Build:** the Android GitHub Actions workflow now builds the checked-in source directly, without extracting the legacy Alpha 28 ZIP over changes. The APK is debug-signed and still requires real-device verification.
