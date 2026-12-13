# Qingming Blender studies

Open `studies.html` from the project HTTP server. Choose the pack horse,
two-humped camel, tea seller or Sun family tavern. The figures default to the
first Blender build on the left and the refined build on the right. The
Compare menu also offers the original procedural models. Both canvases share
camera, scale, lighting and animation time. Drag either to rotate both, select
Portrait or Storefront, and pause walking to inspect a pose.

The tavern baseline uses the game's actual traced shell, roof, timber
generator and projected scroll image in studio light. Its full district
lighting, crowds and props are visible in the world. Details hidden by the
painting are artistic interpretations. The tavern has no playable interior.

## World integration

The daylight game loads the refined models by default. **View in the painting**
opens the district comparison. Close it to play. Append `&blender=off` to
any of these links to see the previous game geometry and skip all GLB requests.
The first three experimental figures remain available via `&blender=first`.
The painted and classic views also keep their original models.

| Subject | Comparison link |
| --- | --- |
| Rainbow Bridge | [Arch and deck](../world.html?scene=bridge&compare=bridge) |
| City gate | [Stair and passage](../world.html?scene=gate&compare=gate-platform) · [Upper gallery](../world.html?scene=gate&compare=gate-tower) |
| Waterfront | [Far hall](../world.html?scene=bridge&compare=far-hall) · [Tea shed](../world.html?scene=grain&compare=tea-shed) |
| Grain boats | [Working boat](../world.html?scene=bridge&compare=boat) · [Cargo](../world.html?scene=grain&compare=grain-boat) · [Covered barge](../world.html?scene=grain&compare=boat-2) |

`src/landmarks.js` maps local geometry to the annotation data. The bridge
uses the same curve as the walking and mast-clearance code. Re-export if
its span, width or profile changes. The gate includes stone facing around
the existing through passage and stair. Each shop fits its footprint,
orientation, eave and ridge elevations. Open shops have a walkable aisle
between the counters and back shelves. The roof, merchandise and concealed
details interpret the painting.

The large boat uses the same rocking frame as its 13 crew, steering gear,
winch, tackle and moving mast. The grain district shares a covered barge mesh
between three berths. Nearby pack horses and camels share the refined figures
but retain their individual poses. Mounted riders keep the combined rider and
horse model. Files load once per district and fail independently. Buildings
switch to their original geometry beyond 3,600 game units. Reflections use
simpler geometry for the architecture and street actors.

## Rebuild

Use fresh Blender 4.5 LTS background processes from the project root.
All scripts start with an empty scene. Save manual edits elsewhere before
rebuilding. The scripts can run independently.

```sh
blender --background --python tools/build_studies.py
blender --background --python tools/refine_studies.py
blender --background --python tools/build_landmarks.py
```

Alternatively run each script directly with Python 3.11, bpy 4.5.17 and
NumPy 1.26.4. The first script writes the three GLBs and the editable
scene in `assets/studies`. The second writes the four GLBs and matching
scene under `assets/studies/refined`. The third writes nine GLBs and
`landmarks.blend` in the same directory. To generate one figure in either of
the first two scripts, append
`-- horse`, `-- camel`, `-- seller` or, on the second script,
`-- tavern`. The objects are spaced apart only after GLB export.

The loader supports one baked indexed mesh with float VEC3 attributes
POSITION, NORMAL, COLOR_0 and _QING. The latter stores signed part ID,
surface kind and eyelid displacement. One Blender unit equals 60 game units.
The first build uses material IDs 1–7. The second uses 21–36, with
short-range occlusion baked into the pigments via Blender BVH rays.
The shaders in `src/finishes.js` supply surface detail in WebGL using the
shared wood, linen, stone and tile maps plus procedural skin and coat detail.
Standalone GLB viewers and Blender display the rest pose and vertex paint.
The game supplies the rig animation and fine surface shading at runtime.

## Checks and measurements

```sh
node tools/check_studies.mjs
node tools/check_landmarks.mjs
node tools/check_world.mjs http://127.0.0.1:8176
node tools/check_study_views.mjs http://127.0.0.1:8176
```

The two browser tests need an HTTP server, Playwright and Chromium. Set
PLAYWRIGHT to the module path and CHROMIUM to the browser executable if needed.
They check movement, the boat sequence, the district comparisons, the first version and missing-file fallback.

**Measure draw time** alternates the two canvases at 640 × 560. It discards
three warm-ups and reports the median of 11 samples per model. Each sample
covers a clear, a single draw and synchronous one-pixel readback. Network,
CPU mesh creation, upload, animation updates and the rest of the world are
excluded. Compare paired measurements from the same browser run. Times
depend on the graphics driver and device. Buffer totals count vertex,
surface and 32-bit index data only. The new assets add to district memory
use because the original geometry remains available.
