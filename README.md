# 清明上河图 · Along the River

Made by Bo Wang ([bo@pencel.ai](mailto:bo@pencel.ai)).

Live at **https://bowangisu.github.io/qingming/** (GitHub Pages, from `main`).

Zhang Zeduan's handscroll *Along the River During the Qingming Festival* (Northern Song, early 12th century,
24.8 × 528.7 cm, Palace Museum, Beijing), unrolled from right to left as you scroll. The camera stops at seven scenes
along the 5.3 metres of silk. At each one it zooms in, numbered labels point out the details, and a short text explains
what you are looking at. Between scenes it pulls back to show where you are on the scroll, then flies on to the next.
After the last scene it pulls out to the whole scroll, and as you keep scrolling the scroll rolls back up from its far
end and closes as it began, beside four closing notes: what the scroll shows, the debate over its title, whether it
celebrates or warns, and its own journey to the Palace Museum.

The picture is the real painting, a 38,414 × 1,800 pixel public-domain scan, not generated artwork. The ripples on
the water, the drifting mist and the shading around each subject are drawn live over it. In every scene the painting
also moves: donkeys, camels and porters bob as they walk, sedan chairs sway on their bearers' poles, the boats rock
while the Rainbow Bridge stays put, the crew lean on their poles, onlookers and shopkeepers gesture, and the willows
move in the wind. That movement is the painting's own
brushwork shifted a few pixels at a time, not redrawn. The crows and swallows are the one addition, drawn for this
page.

**Every scene can be walked in 3D** (`world.html?scene=<id>`, entered from the lacquered plaque in each scene). Each
view rebuilds its stretch of the scroll as a small world you can go all the way round. It opens on the painting, flat,
then lifts into 3D: the buildings, boats, sheds, stalls and umbrellas are rebuilt as simple models dressed in their
own painted timbers and tiles, and the figures, trees and carts are modelled in the round, with positions based on the
painting. The ground is the painting laid back down on the ground it shows, and you walk a porter from the end of
the scroll among them.

| scene | `?scene=` | what is rebuilt |
|---|---|---|
| The road into town | `road` | the bare trees, the charcoal donkeys on the path, a plank bridge you can step up onto |
| Willow for Qingming | `willow` | the sedan chair with willow on its roof and its party, riders on the lower road, a farmhouse, the old willows |
| Grain on the Bian River | `grain` | the river, the grain boats moored at the bank, porters carrying sacks ashore, the eating sheds |
| Under the Rainbow Bridge | `bridge` (the default) | the bridge, the big boat and the near miss, eleven more boats, about forty buildings and stalls, the trackers |
| Through the city gate | `gate` | the gate's platform with its walkable outer stair and passage, the tower on top, the camel caravan, the travellers outside |
| The Sun family tavern | `tavern` | the tavern and its neighbours, the halls across the street, the storyteller's crowd, sedan chairs and donkeys |
| Dr. Zhao's shop | `end` | the shop and its remedy boards, the square well, the parasols, the halls across the street; the porter here inspired the two playable travellers |

When the scroll has rolled up again, after the closing notes, a gallery of the seven scenes (a picture of each in 3D,
made by `tools/make_thumbs.mjs`) leads back into any of them.

**Music** starts off. Choose the arrow beside **Music** in the header or in a 3D scene to switch scores.
The default is a short solo guzheng adaptation of passages from 高山 (*High Mountains*) and 流水
(*Flowing Water*) in Zhu Quan’s 1425 guqin collection
[*Shenqi Mipu*, NCL 06794, PDF pages 30–31 and 33](https://commons.wikimedia.org/wiki/File:NCL-06794_臞仙神奇秘譜.pdf).
It uses selected string patterns, simplified slides, octave repeats and freely timed phrases.
`python tools/render_qin.py` renders the 1:58 loop with synthesized strings, NumPy and ffmpeg.
Music selection and playback preferences are saved separately. Switching districts keeps this track playing.

**District music** includes 河上春晴 (*Clear Spring Day on the River*), an original piece for a plucked zither like the guzheng and an
end-blown flute like the xiao, in the pentatonic gong mode on D, about two and a half minutes, looping. It is composed
and synthesized note by note in `tools/make_music.py` (nothing sampled or recorded): the zither's strings as sums of
decaying partials with a pick's click, its left-hand bends, shakes, falls and sweeps across the strings; the flute's
breath, swells, late vibrato and grace notes; a synthesized hall. *Music* on the title page or in the header turns it on
(browsers only allow sound after a click); the choice is remembered on the device, and the piece carries on from where
it was between the scroll and the river scenes. *Willow Shade* plays along the willow path, on the country road
and by the well. *Market Steps* plays at the city gate and the tavern. Each track remembers its own position.
Run `python tools/make_scene_music.py` to render both variations with the original instruments.

## Tea and dress on Tavern Street

In **Activities**, select **Walk to the tea stall at Sun Tavern** or go directly to the
[tea host](world.html?scene=tavern&meet=tea-host) under the parasol beside the tavern.
Talk to her to start the ceremony, or use the tea card in **Activities** for a quick view.
The tea seller on Rainbow Bridge can also introduce the demonstration. These views
pause the world and return you to your original position, including when riding.

- [Tea on Tavern Street](world.html?scene=tavern&activity=tea) is a 39-second 3D demonstration.
  Watch the host grind, warm the bowl, sift, pour, whisk and serve. Select **Join the
  whisking** before the whisk appears. During the close-up, swipe across the bowl,
  tap **Whisk** or press Space in short strokes. Sixteen strokes fill the meter.
  **Try whisking** at the end repeats the challenge. **Replay** starts the whole sequence.
  Select **中文** or **English** for matching Kokoro narration and subtitles.
  The host uses the same voices as in the street. Both practice outcomes have
  their own recordings. **Sound** controls the effects separately.
- [Northern Song dress](world.html?scene=tavern&activity=wardrobe) presents the tea host,
  two guests, a porter, a dockhand and a scholar. Drag or use the rotation slider,
  then choose **Look closer**. Use **Stand still** or **Walk** to compare the drape at
  rest and in motion. Reduced motion starts the figures at rest. Close either view with × or Escape.

### Evidence and interpretation

The host wears a straight-front *beizi* over a light shirt and a pleated skirt.
The [Henan Museum's study of late Northern Song figures](https://www.chnmus.net/ch/collection/appraise/details.html?id=512158796610969072)
describes layered dress, side openings, sleeve widths and coiffures. The
[Palace Museum discussion of Zhang Zeduan's scroll](https://www.dpm.org.cn/forum_detail/99722.html)
and a [study of Song clothing in the painting](https://library.sdlivc.edu.cn/info/1060/5914.htm)
inform the contrast between shorter working jackets and longer robes.

The [Chinese Museums Association exhibition on tea](https://www.chinamuseum.org.cn/detail.html?contentId=921&id=14)
describes powdered tea, whisking, black bowls and judging the foam.
The [Chinese Intangible Cultural Heritage archive](https://www.ihchina.cn/art/detail/id/28104.html)
describes mixing a paste and building froth. The game compresses the water additions
and omits the transfer of powder from the grinder to the sieve. The tea shelter,
dialogue, specific costumes, colours and scoring are interpretive. The scene does
not establish that these individuals or this performance appear in the painting.

### Rebuilding and testing

Run `python tools/build_diancha.py` with Blender 4.5's bpy package to export
`assets/studies/refined/willow-host.glb` and `diancha.glb`. The host shares a model
with the street. A separate WebGL2 view uses the same geometry convention as the
game and loads its utensils on demand. The hand targets follow the utensils, with
elbow positions solved for both arms. The camera switches to a stable view under
reduced motion. The tea surface uses a procedural shader to simulate foam.

With the local server and Playwright available, run
`node tools/check_diancha.mjs http://127.0.0.1:8176` and repeat with `--mobile`.
The check verifies the host’s English and Mandarin MP3 requests, the foam challenge,
all six outfits and return to the street. Run `node tools/check_residents.mjs http://127.0.0.1:8176`
to check both voice tracks for all six added residents.

## The brush case

[Play the story](world.html?scene=road&meet&story) or choose **Play story** in any 3D district.
Carry Old Shen’s gift to his daughter Mei. Follow each route or steer to explore on your own.
Talk to the marked resident and choose **Show the brush case**. Choose **Search the painting**
to solve the clue on the original handscroll. Tap the detail, move the cursor with the arrow
keys and press Enter, or choose an answer. **Hint** and **Enlarge** help with small details.

Each district adds a seal. The player’s choice at Rainbow Bridge changes Mei’s response and
the detail included in the downloadable map. The story is fictional. Progress survives
a reload in this tab. Replaying leaves the side stories and coin balance intact.
The seven clues and crop coordinates live in `src/letter.js`. Run
`node tools/check_quest.mjs http://127.0.0.1:8174` with Playwright and the preview server.
Append `--mobile` to start on the bridge and test the other ending.

## A porter’s journey

Start at [the charcoal road](world.html?scene=road&meet&journey) or open **Journey** in any 3D district.
Walk along the street, or choose a destination in the journal for a guided walk. Steer to take over.
The small map follows the porter and traces the route. A red pin in Journey shows your location
on the original scroll. District names change with your position.

Click the small map or press **M** to see the whole scroll. The red dot is your position.
Use **Around me** to see nearby vehicles. Select a numbered destination and **Look closer**
to inspect a different place. On foot you can start a guided walk from the map.
Press **M** or **Esc** to resume.

Choose **Find Drover** for *Two halves of a tally* or **Find Boatman** for *Who saved the boat?*
Press **E** or tap the speech bubble on arrival. The delivery route and the version of the bridge story
you tell affect later replies. The tab remembers your progress, coins and tea errand across district
changes and reloads. These are fictional stories inspired by the painting.

**Compare** opens a subject list with synchronized zoom. Use **Pick in scene** to tap a subject, or open a
comparison from a numbered note. The original side uses full-resolution scroll tiles and source annotations.
The other side is a camera view of the actual scene. Invented passersby have no individual source portrait.
The original and reconstructed views can differ in perspective and pose.

### One continuous scroll

[Walk from the gate to Rainbow Bridge](world.html?scene=gate&walk=bridge) or
[walk the full route](world.html?scene=road&walk=end). All seven starting links share the same
roads, water, player, collision map and vehicles. The city gate is a physical passage through the
wall. Walking through it keeps you in the same world. The older `&city` links also open this map.
Add `&district` to load an individual scene for comparison.

The browser loads geometry up front, then keeps up to four full-resolution strips of the scroll
over a lower-resolution panorama. Sun and sky shadow maps follow the player.
The small country stream and the main river have distinct shorelines. The guided route uses
the bridge deck, follows the bends of the road and can detour around people and carts.

[Compare at the gate](world.html?scene=gate&compare=city-gate) shows the current location
and twelve views along the route. **Slide to compare** overlays the painting on the reconstruction
using the same crop and projection. The original tracings share one coordinate system. Placement
of the streets, shopfronts, boats, trees and passersby in the gaps is inferred, as are building
depths and obscured walls.

Run `node tools/check_scroll.mjs http://127.0.0.1:8000` with Playwright and a local server.
It walks the full route both ways, checking player displacement, ground contact, the bridge crossing,
district order and scene requests. `tools/check_city.mjs` checks walking, riding, carts and
comparisons. Add `--mobile` to that test for the portrait touch layout.

## Choose a character

Open [Character](world.html?scene=tavern&activity=character) in the 3D toolbar.
On a phone, tap the person icon. Pick the indigo-clad male traveller or the
jade-clad female traveller. Both share the same reach, pace and abilities.
Switching keeps your current location, vehicle, cargo and story progress.
The browser remembers your choice on this device.

## By road and river

Open **Activities** in a 3D district to [ride across the plank bridge](world.html?scene=road&activity=horse),
[row under Rainbow Bridge](world.html?scene=bridge&activity=boat), or
[deliver baskets by handcart](world.html?scene=tavern&activity=cart). Selecting an activity
resets that trip to its starting point.

For free exploration, open [Activities at Rainbow Bridge](world.html?scene=bridge&meet&fleet)
and choose a district under **Explore freely**. The list includes distant moorings and vehicles
outside the walking area. On foot, press **F** by a blue dot to take control or by a gold
dot to ask the owner. You can also press **E** to talk to the owner and choose **May I borrow…**.
Accept the loan or decline it. Owners collect their vehicles when you get off.
New replies use the device's English or Mandarin voice when available.

The freighter in the bridge rescue and the passenger boat under tow stay with their crews.
Vehicles start in nearby clear space when their painted positions overlap a bank or building.
Unattended vehicles stay where you leave them until you reload.

Use **W/S** to move forward or reverse, **A/D** to steer and **Shift** to go faster.
If you meet a pedestrian head-on, steer around them or back up. Glancing contact lets
the horse slide past, and it can pivot away from a post or wall.
On horseback, tap **Run** or press **R** to switch between a trot and a run.
Hold **Shift** for a temporary gallop or tap **Gallop** to keep that pace.
In the skiff, **W** moves toward the stern, the direction the rower faces.
Arrow keys, the touch pad and tapping a destination also work. Press **F** to get off or use
the on-screen button. In open water, **Return to dock** resets the rowing trip. **Return to start**
returns you to your previous position and the free exploration boat to its mooring.
The three delivery trips have fixed destinations. The browser remembers completed trips.

## Run it

```bash
python3 -m http.server 8000      # from this folder
# → http://localhost:8000/
```

Any static server works. The page needs WebGL 2 (current Chrome, Edge, Firefox and Safari all have it). A link to a
scene opens on it: `#road`, `#willow`, `#grain`, `#bridge`, `#gate`, `#tavern`, `#end`.

Controls: scroll or swipe to read; <kbd>←</kbd> goes to the next scene and <kbd>→</kbd> to the previous one (reading
runs leftward); the seals above the strip map jump to a scene. With *reduce motion* set in the system, flights become
cross-fades, the slow push-in stops and the water and mist hold still.

With the server running and Playwright's Chromium installed, run
`node tools/check_world.mjs http://127.0.0.1:8000` to check all seven scenes, the stair and passage, both
bridge decks and the near miss. Set `PLAYWRIGHT` to the module path if installed outside the project.

Run `node tools/check_journey.mjs http://127.0.0.1:8000` to test the two storylines, or append
`--reverse` to walk back from the well and check comparison canvases.

## How it works

| piece | file | what it does |
|---|---|---|
| Story | `src/story.js` | The seven scenes in reading order: the rectangle the camera frames, the details to circle (centre, radius, label, which way the label leads), the text. Coordinates are master-scan pixels, read off full-resolution crops. |
| Timeline | `src/main.js` | Scroll position, in screen heights, becomes a sequence: a closed scroll, unrolling, then *fly → hold* for every shot, and a last flight out to the whole scroll, then the roll-up (the camera follows the roll back to the start and closes in) and the closing notes, which appear one at a time. Flights use van Wijk & Nuij's smooth zoom (2003), which pulls back in proportion to the distance travelled. During a hold the camera pushes in slightly while the numbered labels appear one after another, each with a leader line that ends in a small dot on its subject. The scroll's unrolled edge only ever moves left as you read on and stays just off-screen. |
| Layout | `src/main.js`, `styles.css` | Wide screens put the painting full-bleed with the text in a column that alternates sides; the subject is framed in the space left over. Narrow screens put the painting in the top half and the text below it. On a screen too short for both paragraphs, they take turns. |
| Renderer | `src/renderer.js` | WebGL 2. Draws the painting tiles, the blue-grey mount silk, the rolled part of the scroll on its rod with jade knobs, and the shadow on the table. In the same pass it draws ripples on open water (UV displacement and shimmer, limited by a water mask), mist over the countryside at the start, and the spotlight that dims and desaturates everything outside the subject. |
| Moving layer | `life/rigs.json`, `tools/make_life.py`, `src/renderer.js`, `src/birds.js` | A *rig* is a region of the painting that moves in place: `gait` (a bounce on each step, for walkers and pack animals), `rock` (a turn about a pivot, for boats and gesturing figures) or `wind` (a sway that grows with height, for trees). Each rig's outline is cut down to the brushwork inside it, so only the figure or the branches move and the bare silk stays still. Outlines listed under `still` (the Rainbow Bridge) are cut out of every rig, so the boat can rock under the bridge without dragging it along. The masks go into one atlas, and the tile shader adds up the rigs' displacement, at most 32 in view at a time. Movements grow a little when the camera is far out, so they still read. Birds are SVG over the painting, multiplied into it like ink. |
| Tiles | `src/tiles.js` | A four-level WebP pyramid (1, ½, ¼, ⅛). The two coarse levels (about 1 MB) load at start. The fine levels load where the camera is and where it is going next, and the least recently used are released. |

### The scenes in 3D

The painting is read as an oblique view of a small world: X along the scroll, Y up, Z away from the painter, any river
at Y = 0 and the land raised to Y = 110. A point (X, Y, Z) is painted at *u* = X + 0.7·Z, *v* = 1300 − 0.5·Z − Y
(master px). That one formula does most of the work:

- **The ground is the painting.** The river, the banks and their timber revetments have no texture of their own. Each
  fragment looks up the painting at its own painted position, so from the painter's direction the ground is the scroll
  exactly, with no cut edges anywhere, and from any other direction it is still the same continuous silk.
- **Gaps are filled from the painting.** Where the painting shows something that is rebuilt (the bridge, the boat) or
  a strip it never shows (the water behind a bank), the ground uses the painting's own blank water or silk instead,
  in the tone of the painting around it. `tools/make_world.py` writes masks for what is open water and what is land,
  and those tones.
- **Standing things fade from the side.** Houses, crowds and trees on the banks are only painted on the ground, so
  seen from far round the side they would lie flat. There they fade toward blank silk, and everything dissolves into
  mist beyond the painting's edges and a short way from the bridge.
- **The bridge** is a designed, symmetric arch between two feet on the river's edge. Its deck lands on both banks. Its
  faces take the painted strip between the deck and the arch. Open wooden rails follow the deck on both sides.
  Crossbeams and braces follow the underside of the arch. The far side wears the near side, as a symmetric bridge would. The deck is
  planks on the silk's weave; the underside is the rafters painted under the arch. The painted right end, hidden
  behind the boat's mast, takes the left end's timbers.
- **The grain boat at Rainbow Bridge** in `src/grain-boat.js` takes its heading from the ends of the painted
  waterline. Its planked hull, cabin, roof deck and thirteen crew members share a rocking frame. The crew's
  hands follow the oars, poles, hauling line and windlass as the mast lowers. The dimensions and poses
  interpret the painting, including parts hidden from the painter. Open `world.html?scene=bridge&boat` to
  orbit the boat, or choose **Boat view** on the walk. Escape returns to the walk.
- **Each scene** covers a stretch of the scroll at its full height (the bridge: x 16,400–22,800), read as the
  painting in two halves (so each texture stays within what phones hold) with masks for open water and land beside
  it. A scene without a river (road, willow, gate, tavern, end) is all land.
- **Floor plans** in `life/world-layout.json` give the buildings, stalls and bridges dimensions independent of
  the scroll’s perspective. Each rectangle starts at its front left corner `at: [X, Z]`. The three values in
  `size` are frontage, depth and height above the floor. The angle turns the frontage from +X toward +Z in degrees.
  The roof values are rise, overhang and ridge inset. A shop appearing in two scenes uses the same plan in both.
  The scale is estimated from the figures, with a porter 120 units tall in the gate and tavern scenes.
- **Painted surfaces** retain the original traces in `life/world-<scene>.json`. The baker uses each trace for
  the ground mask, texture coordinates and visibility depth, then fits the same faces to the plan. This keeps
  a building’s painted tiles and timbers attached as its proportions change. A hidden side borrows its opposite
  side, mirrored. The camera, walking boundaries, map and shadows use the fitted geometry.
- **Construction details** (`src/construction.js`) are built at load time from the baked models. The traced roof
  slopes curve up to the ridge and lift at the corners, keeping the original painted texture coordinates. Posts,
  brackets, balcony rails, bridge timbers, parasol ribs and planks share one static mesh. These details interpret
  the painting. They are not surveyed dimensions. The gate's lower stair can be climbed to the landing above the
  street. The upper flight is architectural detail. The passage beneath keeps its original walking height.
- **Daylight** in `src/daylight.js` fades in as the scroll lifts. Compare
  `world.html?scene=bridge&boat` with `world.html?scene=bridge&boat&classic` for the earlier lighting.
  At load time the renderer draws a 2048 × 2048 sun depth map and four 1024 × 1024 views of the static
  geometry in a second depth texture. Those four views estimate how much sky reaches a point under an eave
  or an arch. The shader combines filtered sunlight, cool skylight and an approximation of warm reflected
  light. These maps are separate from the depth image that decides where to use the painted surface.
- **Materials** in `src/materials.js` use four seamless maps for wood, stone, fired tiles and linen.
  The red and green channels store the tangent normal, blue stores roughness and alpha varies the base colour.
  The shader uses a GGX specular response to sunlight. Beams follow the grain, tiles follow the roof pitch
  and the weave follows the garment through a step. Regenerate the maps with `node tools/make_materials.mjs`
  using Node 22.2 or newer. No baking step is needed to view the checked-in maps.
- **Atmosphere and water** share the same sun direction. The river uses the local wave slope to distort
  a mirrored view of the scene, strengthen reflections at grazing angles and break up highlights. The
  distant trees, roofs and towers are procedural scenery beyond the walkable area, imagined to carry the
  horizon through camera turns. They do not change the scroll, map or walking boundaries.
- **Other boats** and the `&painted` version of the grain boat use the original painted hulls and cabins.
- **The playable travellers** in `src/figures.js` draw on the porter outside Dr. Zhao’s shop. Open
  `world.html?scene=bridge&porter` for the full figure or `world.html?scene=bridge&portrait` for a close-up.
  Drag to orbit and use the wheel or pinch to zoom. Both travellers follow the slope of the bridge and
  the two covered baskets swing independently from the shoulder pole. The jackets,
  red scarf, knotted parcels and double gourd are interpretive additions.
  Hold **Shift** to run or toggle **Run** on screen. **Space** jumps, **B** bows, and nearby
  onlookers can nod back. The buttons work with the touch pad. `src/porter.js` times the
  takeoff and landing relative to the walkable surface. Jumps preserve the existing boundaries.
- **Walking** in `src/skeleton.js` uses 15 bones per pedestrian. Two-link inverse kinematics positions
  each ankle. Adjacent bones share the mesh at the knees, elbows, waist and neck. The same pose drives the
  moving shadow. Each traveller holds the pole with both arms while each load pivots under it. The boat crew
  use their own arm solver to keep their hands on the moving ropes, oars and poles.
- **Figures and trees** in `src/street.js` use the porter's height and the painted positions as guides.
  Local +X points forward. The crew and street figures share shaped faces and folded robes. Finer features,
  expressions and colours interpret the small brush marks in the scroll. Cart wheels turn by the distance
  travelled divided by the wheel radius. Each sedan chair and both bearers move as one group.
- **Street and river details** include forked bare trees, pines and willows, clay jars on counters, pack animals,
  covered carts and the moored grain barges. Tree roots occupy space on the walking map. A second, lower-resolution
  shadow map follows moving figures. The renderer shares meshes, skips objects outside each view and simplifies
  distant figures and reflections. The static shadow map includes trees at rest.
- **The earlier cut-paper view** remains available with `&painted` appended to any scene URL. It uses the original
  traced sprites, which turn toward the camera. The default view skips downloading those textures. Both versions
  start on the same flat painting. The 3D shapes, colours and poses are artistic estimates.
- **Routes** in `life/world-<scene>.json` guide the people, animals and carts through the scene. Each group fades
  at the ends of its route. The trackers lean into their towline and their boat surges against it.
- **The near miss** (*Watch the near miss*, or by itself the first time the porter reaches the crown): the big boat
  swings in toward the arch with its mast up; the crew lower it and brace two poles against the arch, the bow recoils,
  someone lets a rope down from the deck and the crowd at the railing leans out. It ends exactly as painted.
  Captions tell it; the Watch button also flies the camera through it, low on the water, under the arch and along the
  railing. Dragging takes the camera back.
- **Reflections, shadows, outlines:** everything standing is drawn a second time, mirrored in the water's plane, at
  half size; the river samples that picture, broken up by its ripples. Soft shadows sit under every figure, cart,
  stall, building and boat, and under the arch. Thin ink lines, a ribbon the vertex shader widens to a pixel or so
  on screen with a wavering weight, follow the edges of everything rebuilt (roofs, eaves, walls, gunwales, the
  bridge's rails and arch), so its invented sides read as brushwork. None of it shows while the scene is flat.
- **Sound** turns on positional effects. The mix uses short tones for footsteps, hooves, birds, bells,
  shop bowls and creaking wood. The near miss adds the pole impact, the rope pulling tight and the crew's calls.
  Between events the effects fall silent. Music and spoken dialogue have independent controls.
- **Points of interest:** seals on the bridge, the big boat, the stalls on the deck, the wine shop, the trackers and
  a restaurant open notes. The notes quote Meng Yuanlao's memoir of Kaifeng, 东京梦华录 (1147), where it has
  something to say, describe what the painting shows where it does not, and link back to the scroll's scenes.
- **Conversations** are imagined exchanges based on activities in each scene. Try
  `world.html?scene=bridge&meet` to start near a boatman. Approach a pedestrian and press **E**, select the
  speech bubble or tap the person. Ask about the scene, then choose Farewell or press Escape to resume walking.
  [Meet the storyteller’s audience](world.html?scene=tavern&meet=storyteller).
  Press **Q** or tap the numbered arrow next to **Talk** to switch between nearby people. Each
  speaker remembers your visit across district changes and reloads in this tab. In
  `src/neighbors.js` each district and figure ID has its own role, two questions and replies,
  greeting and return greeting. Conversations and inferred occupations are fictional, including
  the passers added for street life. The historical notes remain separate.
- **Voice** offers 703 NPC lines and 11 tea ceremony cues in English and Mandarin,
  including clues, side quests and return visits.
  [Try the boatman in Mandarin](world.html?scene=bridge&meet&voice=zh). Press **E** to talk.
  Select **中文** or **English** during a conversation to hear the current line again in that language.
  **中文** displays simplified Chinese above the English line. Choices and navigation stay in English.
  **About this view** also has a language selector. The browser remembers the voice language and
  mute setting independently. A link with `voice=zh` or `voice=en` previews that language without unmuting.
  Speech is synthesized offline with Kokoro using 20 English and 8 Mandarin voices shared across
  168 roles. Only the selected recording is fetched. Music and effects fade under speech and the
  waveform controls jaw movement. **Replay** repeats the current recording.
  To regenerate, install `kokoro-onnx`, Node and ffmpeg, then run
  `python tools/make_dialogue.py kokoro-v1.0.onnx voices-v1.0.bin` with local model files.
  For Mandarin, also install `misaki[zh]==0.9.4` and append `--mandarin`. This reads
  `src/mandarin.js` and writes to `assets/voices/zh/`. Append `--missing` to skip existing files.
  Run `node tools/check_audio.mjs http://127.0.0.1:8174` with Playwright and a local server to check playback.
- **Tea on Rainbow Bridge** starts with the boatman in blue. Choose *Find the tea seller* and *Walk to tea seller*.
  Talk to the seller in the plum robe. Buy a bowl for one of your two coins, or carry the boatman's prepaid flask
  for free. Choose *Walk to boatman*, talk to him again and deliver it for a coin. Walking manually works too.
  Innkeepers and street vendors also sell tea. The journal keeps purchases and the delivery in this tab.
- **Life in the street** uses the pedestrian skeleton to turn heads and shoulders, lift a hand and offer a bowl.
  Bridge witnesses follow the bow during the near miss. In daylight a shared wind moves shop signs, hems, reeds
  and branches. Floating leaves, ripples along the submerged bank and the grain boat's wake follow the water.
- **Riverbanks and tracks** in `src/landscape.js` add sloping silt, reeds and mooring timbers along the
  river outline. Wheel tracks, grassy margins and distant groves are interpretations of the surroundings.
  They leave the flat painting and walkable boundaries intact.
- **Walking:** the porter goes anywhere the ground allows: up the bridge's deck between its railings, down the ramps
  and about both banks, through the gate's passage, up onto the plank bridge, along the streets, within reach of the
  scene's centre and inside the painting's edges. Rivers and the enclosed buildings and stall tables stop him (he
  slides along them); open sheds and teahouses he can walk into. Away from the bridge, strollers from along the
  scroll walk lanes down the streets and step aside for him. The arrow keys or WASD steer him in the screen's directions whichever way the camera faces, Shift hurries
  him, the lacquer pad does the same by touch, and a tap or click on the ground walks him there (the tap is traced
  down the camera's ray to the first surface under it, deck or bank). A small map shows the river, the bridge, the
  buildings, him and which way the camera looks.
- **Camera:** it opens on the painting through a very long lens far off along the painter's own line of sight, with a
  shear that turns its picture into the scroll's oblique one. Then it lifts into an ordinary perspective camera that
  follows the porter. Drag to go round (all the way), wheel or pinch to come closer. When a wall or a roof comes
  between it and the porter, it steps in front of it; inside the gate's passage it swings round to look along it, and
  the masonry is drawn see-through from inside.
- **Buildings where the painting shows nothing:** a face of a building that the painter never saw, or saw only as the
  thing in front of it, would otherwise wear stretched paint. There the viewer draws the building itself, in the
  silk's own tones: grey tiles in courses with a dark ridge and eaves, timber posts and lintels over plaster with
  lattice windows (or plank shop fronts), brick for the gate's platform, rafters under the eaves. The bake writes a
  depth map of what the painter saw (`depth.png`: how near the nearest rebuilt surface is at each point of the
  painting, and where a figure or tree was painted over it), so each face shows the painting only where the painting
  really shows that face. Every roof also has a ridge beam, eaves with a fascia and a soffit, and corner posts.

```bash
for s in road willow grain bridge gate tavern end; do
  python3 tools/make_world.py life/world-$s.json source/Alongtheriver_QingMing.jpg assets/world/$s
done
```

After changing only the plans, placement or starting views, reuse the existing masks and textures. Run the
following from the repository root with Python 3.10 or later, NumPy and Pillow. Changes to painted outlines
still need the full bake above.

```bash
for s in road willow grain bridge gate tavern end; do
  python3 tools/make_world.py --layout life/world-$s.json assets/world/$s
done
node tools/check_layout.mjs
node tools/check_street.mjs
node tools/check_skeleton.mjs
node tools/check_boat.mjs
```

The layout test checks the baked dimensions, face data and overlapping rectangular footprints at the same
height. The street test checks mesh data, tree roots and river placement. The skeleton test checks
joint alignment, foot placement and load attachments through a stride. The boat test checks the rig and
crew as the mast lowers. With the site running locally and Playwright installed, run
`node tools/check_world.mjs http://127.0.0.1:8091` to check the seven openings, stairs, passages and bridge decks. Append `--painted` to test the cut-paper version.
Run `node tools/check_festival.mjs http://127.0.0.1:8091` for the guided walk, audio, purchase and delivery.
Append `--mobile` to test the speech bubble in a narrow viewport.

Each spec, `life/world-<scene>.json`, is merged over `life/world-common.json` (the porter, the silk swatch, the
strollers). It holds the region, any river's outline in world coordinates and the painted outline of open water, the
bridge's design and its painted curves, the boats' painted waterlines and gunwales, the buildings, the people's
outlines and cut-out boxes (many are the moving layer's rigs), who walks, the sounds, the notes and the page's text.
The bake also writes `tools/world-masks-preview.png` for the bridge and `tools/world-masks-preview-<scene>.png` for
the others (blue: open water, orange: land) for checking.

### Asset build

```bash
sha256sum source/Alongtheriver_QingMing.jpg   # must be ad9ccd83…6ed02950 (below)
python3 tools/make_tiles.py source/Alongtheriver_QingMing.jpg assets/tiles
python3 tools/make_masks.py assets/tiles assets # water mask, minimap; tools/water-mask-preview.png to check
python3 tools/make_life.py life/rigs.json source/Alongtheriver_QingMing.jpg assets   # rig masks and life.json
```

The scripts use Pillow. `make_tiles.py` only crops and resamples (no colour changes). Each tile is padded by 8 px
from its neighbours so the ripple shader never samples across a seam. `make_masks.py` finds open water inside two
hand-drawn outlines (the canal, the stream at the start). It keeps the smooth, low-detail parts, so boats, the bridge
and the banks stay still.

The master is not committed (`source/` is git-ignored; 19 MB). The tiles in `assets/tiles` are enough to run the page.

## The image

- **File:** `Alongtheriver_QingMing.jpg`, Wikimedia Commons, 38,414 × 1,800 px, 19,320,386 bytes,
  SHA-256 `ad9ccd836874141c985c8db89589d7f6960719eda8281966646eb41a6ed02950`.
- **Status:** a faithful reproduction of a two-dimensional public-domain work. Wikimedia Commons marks it public domain
  (PD-Art).
- **How this copy was obtained:** Wikimedia's servers were not reachable from the build machine. The identical file
  came from the GitHub repository `blueif16/qingming` (`reference/scroll/qingming_commons_38414x1800.jpg`). Its
  checksum matches the one recorded for the Commons file in `XinL123/Into-the-Painting` (`SOURCE.md`). Only the image
  was used from them; neither repository has a license, and no code or text from either is in this project.

## Text sources

The scene texts were written for this page from the sources listed in the page's *Sources* dialog
(`SOURCES` in `src/story.js`): the Palace Museum's record, Chinese press coverage of the scroll's history,
and Song-dynasty studies of Qingming customs, tavern signs, Dr. Zhao's shop and Yu Hui's reading of the
unguarded gate. Interpretations are given as readings, not facts. Distances "along the scroll" are measured from its
right end, at 72.6 px per cm of the scan.

## Adding movement

Rigs live in `life/rigs.json`, in master pixels. Give each one an outline (`box`, `ellipse` or `poly`), a `type`, a
rhythm (`hz`, `phase`) and an amount: `move: [surge, bounce]` for gait, `amp` in degrees with a `pivot` for rock
(plus `move: [drift, heave]`), `amp` in pixels with the pivot's y as the base line for wind. Then rerun
`make_life.py`. A whole boat should use `"mask": "shape"` so it moves as one piece; figures and trees default to
masks cut from their brushwork. Anything that must not move, such as a bridge in front of a moving boat, goes under
`still` as a polygon. Keep movements to a few pixels: more than that and the silk around a figure starts to
stretch.

## Changing the scenes

Edit `CHAPTERS` in `src/story.js`. A shot's `focus` is the rectangle to frame, `[x0, y0, x1, y1]` in master pixels.
Each point has a centre `at`, a rough size `r` (the leader line starts just inside it) and a `label`. `dir` is the way the label should lead (it flips when there
isn't room). Scenes must stay in reading order, from high x to low x. Scroll lengths are set in `build()` in
`src/main.js`.
