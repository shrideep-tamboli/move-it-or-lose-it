# Step 2 · The Endless World

> **You'll build:** a railway track with buildings and lamp posts streaming past forever, while the camera never moves.  
> **Time:** about 60–90 minutes  
> **Starts from:** `learn/steps/01-hello-3d/` (or your own step 1)  
> **Reference checkpoint:** `learn/steps/02-endless-world/`

## 1. Learn the idea

In an endless runner, it feels like you're running forward forever. Here's the secret: **the world moves, not the player.** The camera (and later the runner) stays near z = 0. Every frame, the scenery slides *towards* the camera instead.

Why do it this way?

- The camera code stays simple: it never has to chase anything forward.
- Numbers stay small. If the runner really moved, after 10 minutes their z would be huge.
- We only need a few buildings, because we can **recycle** them.

Think of a sushi conveyor belt. The restaurant doesn't own a kilometre of belt. The same short loop goes round and round. We do the same thing with buildings:

```
 far end (z ≈ -192)                                 camera (z = 7)
   ▲   🏢   🏢   🏢   🏢   🏢   ── all move towards camera ──►  🏢 passed z = 18?
   │                                                            │
   └──────── jump it back by SCENERY_SPAN (210 units) ◄─────────┘
```

When a building passes behind the camera, nobody can see it any more. So we teleport it to the far end of the street. **Fog** (from step 1) hides the far end, so you never see it pop in.

How far should things move each frame? Use the rule from physics class: **distance = speed × time**. Speed is `START_SPEED` (12 units per second), and the time is `dt`.

The ground uses a different trick. The track is one long flat strip, and we don't move it at all. Instead we slide the *picture* painted on it, its **texture**. That's like a treadmill: the machine stays put while the belt moves. Changing the texture's **offset** moves the pattern of gravel, sleepers and rails along the strip.

One more neat fact: the textures are painted with code (the 2D canvas), so the game needs no image files at all.

### Try it without a computer

**The scenery parade (10 minutes).** One student is the camera and stands still at the front of the room, facing the class. Four or five students each hold a sheet of paper with a building drawn on it, standing in a line facing the camera.

1. On each clap, every "building" takes one step towards the camera.
2. When a building walks past the camera, it walks round the side and joins the *back* of the line.
3. Ask the camera student: "Does it feel like you're moving?" Then ask: how many buildings did we need for an endless street? What would happen if someone rejoined the line in the wrong place?

## 2. Design it in your own words

1. If the camera never moves forward, what must move instead, and in which direction: +z or −z?
2. How far should things move in one frame? Write it using speed and `dt`.
3. When should a building be recycled, and where should it go? How will you keep the gaps between buildings the same after recycling?
4. The track is one long strip that never moves. How can it still *look* like it's moving?
5. Which file should hold: the settings, the painted textures, building the scenery, and the main loop?

**Turning it into a prompt.** Explain the "world moves, not the player" idea to the agent in your own words. Your prompt should mention:

- a track texture painted in code with gravel, wooden sleepers and three pairs of rails (one per lane), and no image files,
- new settings in `src/config.js`: lane positions, track width, the length of the recycled strip, and the speed,
- buildings of random sizes and colours, plus lamp posts, on both sides of the track,
- a scroll function called every frame with `speed × dt`, which moves the scenery and recycles anything behind the camera,
- that the track mesh stays still and only its texture slides,
- "the camera must not move" and "no runner yet",
- "explain each function in simple words".

## 3. Build it with your coding agent

| File | New or changed | What it does |
|---|---|---|
| `index.html` | Changed | Only the `<title>` |
| `src/config.js` | Changed | Adds `LANE_X`, `TRACK_W`, `SCENERY_SPAN` and `START_SPEED` |
| `src/utils.js` | New | Small helpers: `clamp`, `rand`, `pick`, `$` and `store`. This step uses `rand` and `pick`. |
| `src/world/textures.js` | New | `canvasTex()` paints a texture with code; `lambert()` makes a material; `trackTex` (gravel, sleepers, rails) and `windowTex` (building windows) |
| `src/world/environment.js` | New | `buildEnvironment()` adds the grass field, track, platforms, buildings and lamp posts. `scrollWorld(dz)` moves and recycles them. |
| `src/main.js` | Changed | The test cube and ground are gone. It calls `buildEnvironment(TRACK_OFFSETS)` once and `scrollWorld(START_SPEED * dt)` every frame. |

Not changed: `styles.css` and `src/world/scene.js`.

**Run it:** in your project folder, run `python3 -m http.server 8765` and open http://localhost:8765/ in Chrome.

**What you should see:** a green field, and a gravel track with three sets of rails and wooden sleepers sliding towards you. There are grey platforms with yellow edges on both sides. Colourful buildings with windows and lamp posts stream past forever. The building colours and sizes change every time you reload.

> **Stuck?** Compare your files with `learn/steps/02-endless-world/` (serve it the same way). Check the Console (F12) for red errors. Missing `export` or a wrong `import` path is the usual cause. If you're really stuck, copy the checkpoint folder and carry on from there.

## 4. Read and explain

1. Open `src/world/environment.js` and find `scrollWorld(dz)`. Which line moves each object closer to the camera? Which line recycles it, and how far back does it jump?
2. `src/main.js` calls `scrollWorld(START_SPEED * dt)`. With `START_SPEED = 12`, how far does the world move in one second? About how far in one frame at 60 frames per second?
3. In `scrollWorld`, the texture moves with `trackTex.offset.y += dz / 4`. Why divide by 4? (Hint: read the comment above `trackTex` in `src/world/textures.js`.)
4. In `buildTrack`, the building loop runs while `i < SCENERY_SPAN / 15`, and each building is placed at `12 - i * 15`. How many buildings are on each side? Why does this make the street loop with no gap and no overlap?
5. The platforms, the yellow edges and the `track` mesh are never pushed into the `scenery` list, so they never move. Why does nobody notice?
6. In `textures.js`, how does `trackTex` know where to paint the rails? Which config value does it loop over?

## 5. Tinker

Predict first, then test. Change it back afterwards.

1. In `src/config.js`, change `START_SPEED` from `12` to `40`.
2. In `environment.js`, change `trackTex.offset.y += dz / 4` to `dz / 8`.
3. In `config.js`, change `SCENERY_SPAN` from `210` to `90`.
4. In `src/world/scene.js`, change `new THREE.Fog(SKY, 45, 150)` to `new THREE.Fog(SKY, 45, 400)`.

## 6. Checkpoint ✓

- [ ] The track's sleepers and rails slide smoothly towards the camera
- [ ] Buildings and lamp posts keep coming forever, with no gaps or bunching
- [ ] You never see a building suddenly appear or vanish
- [ ] The camera stays still
- [ ] You can explain "the world moves, not the player" and how recycling works
- [ ] No red errors in the Console

**Next step:** you'll add a runner you can steer between the three lanes with the keyboard.

## Words to know

- **Texture**: a picture wrapped onto a 3D surface, like wallpaper.
- **Texture offset**: how far the picture is slid along the surface. Changing it every frame makes the pattern move.
- **Recycling**: reusing an object that has gone off-screen instead of making a new one.
- **Scenery**: the background objects (buildings, lamp posts) that move past.
- **World unit**: the game's measuring unit. Here, one unit is roughly a metre.
- **Speed**: how many units something moves per second. Distance = speed × time.
- **Fog**: makes far-away things fade into the sky colour, which hides where recycled things reappear.

<details>
<summary>Answer key (for teachers)</summary>

**Section 4**

1. `obj.position.z += dz;` moves it towards the camera (towards +z). `if (obj.position.z > 18) obj.position.z -= SCENERY_SPAN;` recycles it: it jumps back by 210 units.
2. 12 units in one second. At 60 fps, `dt` ≈ 0.0167 s, so about 12 × 0.0167 ≈ 0.2 units per frame.
3. One texture tile covers 4 world units: the track is 200 long and the texture repeats 50 times (`repeat: [1, 50]`), and 200 ÷ 50 = 4. An offset of 1 slides the texture by one whole tile, so moving `dz` units means sliding `dz / 4` tiles. That keeps the ground in step with the buildings.
4. 210 ÷ 15 = 14 buildings per side, spaced 15 apart, so they cover exactly 14 × 15 = 210 units. Since recycling jumps back exactly `SCENERY_SPAN` (210), a recycled building lands 15 units behind the last one, the same gap as everywhere else. (Lamps work the same way: 15 lamps × 14 = 210.)
5. They look identical all the way along, so a moving one would look the same as a still one. Only things that *differ* along the way (buildings, lamps, the sleepers in the texture) need to move.
6. It loops over `LANE_X` (`for (const lx of LANE_X)`). The helper `px()` converts a world x position into a pixel position on the 512-pixel-wide canvas. Rails are drawn 0.55 units either side of each lane's centre.

**Section 5**

1. Everything streams past more than three times faster. The texture and buildings stay in sync because both use the same `dz`.
2. The ground slides at half the speed of the buildings. It looks wrong, like the ground and the buildings disagree about how fast you're going. This shows why the 4 has to match the tile size.
3. Only 6 buildings per side (90 ÷ 15) and 7 lamps. The street becomes short, so you can see empty field beyond it, and buildings pop in at the far end within view. Lamps no longer fit evenly (7 × 14 = 98, not 90), so two lamps end up bunched together.
4. Fog no longer hides the far end. You can see the end of the track and the edge of the field, and you may spot buildings appearing out of nowhere where they get recycled.
</details>
