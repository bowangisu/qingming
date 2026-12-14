# 虹橋 · A Morning on the Bian River

A continuous ten-second camera move for the Qingming project. The camera
descends toward the water as a crew pushes a freighter through Rainbow Bridge.
The design interprets the painting. The layout beyond the bridge, the life
at the stalls and the boat's passage are artistic reconstructions.

## Open the film

The local delivery folder is `renders/rainbow-bridge`. It contains a silent
H.264 movie, a full-size still and a self-contained Blender 4.5 project.
The Blender file has no linked libraries or required add-ons. In Blender,
use the active camera and scrub frames 1 to 240. The motion is keyframed.
The viewport is set up for solid shading. Use Rendered view or F12 to see
the Cycles materials, river reflections and mist.

## Rebuild

Run from the project root with Blender 4.5 LTS or Python 3.11 with bpy 4.5.17.
Use an empty output directory for changed quality settings, lighting or assets.
Existing complete PNGs are skipped to allow interrupted renders to resume.

```sh
blender -b -P tools/cinema.py -- --out /tmp/bridge-draft --frames 1,120,240 --width 960 --samples 5
blender -b -P tools/cinema.py -- --out /tmp/bridge-master --frames all --width 1600 --samples 10 --blur --save
python3 tools/encode_cinema.py /tmp/bridge-master/frames /tmp/bridge-master
```

For bpy replace `blender -b -P tools/cinema.py --` with `python tools/cinema.py`.
The renderer selects the Apple GPU on Metal-capable Macs. Use `--cpu` to
force CPU rendering. Encoding needs FFmpeg with libx264 and ffprobe. It
checks the 240 source images before encoding and counts decoded frames in
the resulting movie. The master uses 1600 × 720, 24 fps and a 0.34-frame
shutter. The complete animation is rendered by Cycles, with no interpolated
video frames. For a slower high-sample pass, raise `--samples` and set a
new output folder. Larger render sizes retain the 20:9 composition.

## Scene construction

- `cinema.py` assembles the camera, sky, light, animated water, mist, markets,
  skyline and original Blender assets. The renderer works in metres with Z up.
- `cinema_people.py` builds 34 bridge pedestrians, 20 people at the landing
  markets and five crew. Foot placement follows the span and hand positions
  track the punt poles.
- `cinema_boats.py` adds the boat fittings, furled sail, keyframed poles, wind,
  heave and broken bow wave. Nine other vessels are moored on the river.
- `cinema_shores.py` makes the willow branches, leaves, grasses, ivy and rocks.
- The two input libraries are `assets/studies/refined/landmarks.blend` and
  `assets/studies/refined/studies.blend`. See [the model notes](STUDIES.md)
  for how to regenerate those assets.

## Play the reconstruction

Serve the project root and open `world.html?scene=bridge&river` for a wide
view. Zoom in to follow the porter. The regular entry still opens on the
painting. Under **About this view → Graphics**, Automatic adjusts resolution
in response to frame time. High detail raises the pixel budget. Performance
reduces reflection work, distant props and pixel count. The browser stores
the selection locally. Use `&quality=original` for the earlier rendering.

WebGL uses real-time shading, a static directional shadow map and a reflected
view of the riverbank. The browser never needs to load the film or the
Blender project. To rebuild the three small game assets, run the following
from the repository root with the same Blender installation as the film.

```sh
blender -b -P tools/bake_river.py
node tools/check_landmarks.mjs
```

The willow and parasol come from the film generators. The second row of
buildings uses a simplified tavern from `studies.blend` and shop modules.
Five barges reuse the grain district mesh. Their positions and the extra
trees and buildings beyond the painted market are artistic interpretations.

With Playwright and the local server running, use
`node tools/check_morning.mjs http://127.0.0.1:8176 --metal` on a Mac.
This measures 600 animation frame intervals per setting in a moving view
after warmup, then checks the graphics selector and walking at a mobile
viewport size. Omit `--metal` for a portable check. Software rendering
uses a shorter smoke test and is unsuitable for performance comparisons.

### City gate, Sun tavern and grain wharf

Use `blender -b -P tools/bake_districts.py` to regenerate the seven small
props for these districts. The wall sections, pennants, lantern strings,
tea tables, sacks, hampers and piers share the game's material tags. They
supplement the original landmarks. The placement of these props and the
extension of the streets beyond the painting are artistic interpretations.

`src/morning.js` defines the layout, collision footprints, two walkable
decks and the porters' turning paths. `node tools/check_landmarks.mjs`
checks the mesh budgets, shorelines and turning paths. Run the browser
checks with the server running at the project root.

```sh
node tools/check_world.mjs http://127.0.0.1:8176
node tools/check_morning.mjs http://127.0.0.1:8176 --metal --districts
```

The local comparison gallery at `renders/rainbow-game/` has two matched
camera angles per new district and a third view comparing the revised
starting composition with the previous one.

### Charcoal Road, Willow Path and Dr. Zhao’s Well

Run `blender -b -P tools/bake_outskirts.py` to rebuild the timber bridge,
thatched cottage, woven fence, stone well, herb stand and tea vendor.
The districts reuse the willow and market assets from the earlier builds.
The stream in `life/world-road.json` supplies the river outline to
`tools/make_world.py`. The walkable deck and steps remain in the scene
data so the crossing works even when the detailed model fails to load.

The family at the shop shares a detail in the original scroll. The family
relationships, conversations and four new country residents are imagined.
The six new speakers use browser speech synthesis with English and Mandarin
captions. The voice test checks the requested language and text with a
simulated speech queue. Voice availability and sound depend on the device.

```sh
node tools/check_residents.mjs http://127.0.0.1:8176
node tools/check_morning.mjs http://127.0.0.1:8176 --metal --outskirts
```
