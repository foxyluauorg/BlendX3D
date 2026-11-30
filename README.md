# BlendX3D Studio V2

Android-native 3D modeling, sculpting, animation, physics, and rendering studio built in pure Kotlin and OpenGL ES 2.0 with zero external library dependencies.

> **V3 unified (Milestone 11):** one HTML interface, one embedded native Filament viewport, one scene - see `HYBRID-STATUS.md`. The V2 native editor described below is no longer part of the app; its sources are kept in `legacy-native-editor/` (not built).
>
> **V3 (hybrid):** see `HYBRID-STATUS.md`. Host tests: `sh tests/run-all.sh`. Build: `gradle :app:assembleDebug` (needs JDK 17, Android SDK 35, NDK 27, network for Maven + `three.min.js`).

## Features in V1
- **Multi-object scene engine**: Full scene graph supporting Mesh, Light, Camera, and Empty objects with parent-child transform hierarchy and 3D raycast picking.
- **Real Move / Rotate / Scale gizmos**: Interactive 3D X/Y/Z axis gizmos (arrows, rotation rings, scale handles) with touch hit-testing, axis highlighting, and constrained dragging in both Object and Edit modes.
- **Vertex, Edge and Face editing**: Indexed polygon mesh topology with Vertex, Edge, and Face selection modes, wireframe overlays, and direct sub-element transforms.
- **Mesh operations**: Extrude, Inset, Bevel, Loop Cut, Select All, and Delete Faces.
- **Primitive library**: Cube, Plane, UV Sphere, Cylinder, Cone, and Torus.
- **Outliner and object hierarchy**: Tree view with parent/unparent controls, visibility toggles, rename, duplicate, and delete.
- **PBR materials and texture editor**: Metallic, Roughness, Base/Secondary Color, Emission, Alpha, Smooth Shading, quick presets, and procedural textures (Checker, Perlin Noise, Brick, Gradient, Wood Grain, Stripes) with live preview.
- **Node-based material editor**: Interactive touch-draggable shader node graph with Bezier wires, socket wiring, and live compilation to PBR materials.
- **Lighting and camera system**: Multi-light OpenGL PBR shader supporting Point, Sun (Directional), and Spot lights plus Scene Camera objects with FOV and Camera View toggle.
- **Modifiers**: Non-destructive Mirror (X/Y/Z), Array, Catmull-Clark Subdivision, and Bevel modifiers with Bake/Apply All.
- **Sculpting tools**: Surface-raycast Grab, Inflate, Smooth, and Crease brushes with radius, strength, invert, and X-symmetry.
- **Animation and keyframes**: Keyframe insertion/deletion, smooth Hermite interpolation, timeline scrubber, and real-time playback.
- **Real rendering engine**: Built-in offline CPU PBR raytracer with raytraced shadows, reflections, procedural textures, ACES tone mapping, live progress bar, and PNG export.
- **Physics and collision**: Rigid-body physics simulation (Dynamic, Static, Kinematic) with gravity, floor collision, restitution, friction, and object-to-object impulse collision.
- **3D format import/export**: Pure-Kotlin importers and exporters for GLB, glTF 2.0, OBJ, STL (ASCII & Binary), and PLY.
- **Undo/Redo and autosave**: 40-step deep-snapshot Undo/Redo stack plus automatic 30-second & `onPause` autosave with startup recovery.
- **Native BlendX3D project format**: Complete `.bx3d` project save/load preserving all geometry, hierarchy, materials, node graphs, modifiers, physics, keyframes, lights, cameras, and render settings.


## New in V2
- **Blender-style UI**: Blender 4 dark theme (top bar with File/Edit/Render/Window/Help menus, workspace tabs, mode dropdown, tool settings bar, status bar with scene stats, timeline), 4dp square-ish widgets, panel headers.
- **Auto-scaling UI**: every size and font scales from the device's screen size (`UiKit.init`), so phones and tablets get proportional controls. Dialogs are height-limited and scroll on short landscape screens.
- **Professional modelling tools**: vertex/edge/face selection modes, *Advanced Mesh Tools* dialog (extrude, inset, bevel, multi-loop-cut on X/Y/Z, invert/clear selection, flip normals, delete faces).
- **Sculpt mode**: Draw, Grab, Inflate, Smooth, Crease with radius/strength/invert/X-symmetry.
- **Geometry Nodes**: procedural object generation from a node chain (Grid/Cube/Sphere/Cylinder/Cone/Torus sources; Transform, Linear/Radial Array, Twist, Wave, Noise Displace, Subdivide, Bevel, Extrude, Inset, Mirror operators) with presets.
- **Rendering**: soft shadows (jittered area-light sampling), reflections toggle + bounce count, custom render resolution (64-1920 px), transparent background (PNG alpha), background render queue (saves to Pictures/BlendX3D).
- **Files & projects**: GLB, glTF, OBJ, STL, PLY, FBX (ASCII export, ASCII+binary import), DAE/COLLADA; image texture import/export (stored inside .bx3d); asset library (models + textures); version history (30 versions); atomic rotating autosave and crash recovery.

### Transform gizmo (rewritten for exact tracking)
- Move: the object follows the finger exactly along the axis (ray-to-axis projection, no clamping or drift; world delta converted correctly through parent and mesh transforms).
- Rotate: true ring hit-testing and angle-in-plane tracking (right-handed, exact Euler decomposition), works in Object and Edit mode.
- Scale: axis handles scale by the real cursor-distance ratio; the centre cube scales uniformly. Edit mode scales/rotates about the selection pivot in world space.
- Global / Local orientation toggle, Snap toggle (0.25 move, 5 degrees, 0.1 scale), axes pointing at the camera are ignored like Blender.
- Live Location/Rotation/Scale readout (Blender N-panel style) in the viewport.

### More Blender operators
Object menu: Apply Location/Rotation/Scale/All, Origin to Geometry, Shade Smooth/Flat, Cursor to Selected / World Origin, Duplicate.
Mesh menu: Merge by Distance, Subdivide (bake), Flip Normals, Delete Faces, Advanced Mesh Tools.

### Blender layout (V2.1)
Top bar (File/Edit/Render/Window/Help + workspace tabs) / viewport header (mode dropdown, View, Select, Add, Object, Mesh menus, orientation, snap, shading buttons) / left toolbar / docked **Outliner** and **Properties** editors on the right (editable Location/Rotation/Scale fields) / **navigation gizmo** in the viewport (click X/Y/Z balls to align the view, zoom, home, camera) / timeline / status bar. Viewport uses Blender's grey background and grid. The right panel auto-hides on narrow screens and can be toggled with "Panel".

### Blender-style widgets (V2.2)
Vector icons (Canvas-drawn) for the tool bar, shading toggles and Properties tab strip; a real **timeline** (frame ruler, keyframe diamonds, blue playhead you can scrub, jump/step/play, insert/delete keyframe).

## Build
Open the project in Android Studio or build via Gradle:
```bash
gradle assembleDebug
```
Requires JDK 17 and Android SDK platform 35 (`compileSdk = 35`, `minSdk = 26`).
APK output: `app/build/outputs/apk/debug/app-debug.apk`
