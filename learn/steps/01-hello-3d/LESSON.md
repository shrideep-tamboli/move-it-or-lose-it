# Step 1 · Hello 3D

> **You'll build:** a web page that shows a 3D world with a sky, a strip of ground and a spinning cube, redrawn about 60 times a second.  
> **Time:** about 60–90 minutes  
> **Starts from:** an empty folder  
> **Reference checkpoint:** `learn/steps/01-hello-3d/`

## 1. Learn the idea

A 3D game is like a tiny film studio inside your browser. You need:

- a **scene**: the stage where you put things,
- a **camera**: where the viewer stands and which way they look,
- **lights**: without them, everything is black,
- a **renderer**: the artist who looks through the camera and paints a flat picture onto a `<canvas>` on the page.

Every object you see is a **mesh**. A mesh is a shape (the **geometry**, like a box) plus paint (the **material**, like "matt teal").

Positions use three numbers:

```
        y (up)
        │
        │
        └──── x (right)
       /
      z (towards you; far away is negative z)
```

A game is not one picture. It is a flipbook. The **game loop** is a function that runs again and again, about 60 times a second. Each time, it changes things a little, then draws a new picture. Each picture is called a **frame**.

```
   ┌─────────────────────────────────────────────┐
   ▼                                             │
 how long since last frame? (dt) → update → draw ┘
```

Here's the tricky part. Some computers draw 30 frames a second, some 120. If you say "turn the cube a bit every frame", the fast computer spins it four times faster than the slow one. Not fair!

The fix is **dt** (short for "delta time"): the number of seconds since the last frame. Instead of "turn 0.025 every frame" you say "turn 1.5 per *second*", and each frame you turn `1.5 × dt`. A fast computer takes many tiny steps. A slow one takes fewer, bigger steps. Both end up in the same place at the same time.

Think of pocket money: "₹10 per day" is fair to everyone. "₹1 every time you blink" is not!

### Try it without a computer

**The frame-rate race (10 minutes).** Two students stand at a start line. A third is the "clock" and counts seconds out loud.

1. Round 1: Student A is a *fast computer* and takes one foot-length step every second. Student B is a *slow computer* and steps only every *two* seconds. Rule: "each step = one foot-length". Who gets further in 10 seconds?
2. Round 2: same timing, new rule: "each step = (seconds since your last step) × one foot-length". So A steps 1 foot each time; B steps 2 feet each time.
3. Compare. In round 2 they finish level. That multiplication is exactly what `dt` does.

## 2. Design it in your own words

Write short answers before you touch the agent.

1. When the page opens, what exactly should be on screen? Describe colours and where things are.
2. Where should the camera stand, and what should it look at? Guess some x, y, z numbers.
3. What must happen in every frame, in what order?
4. How will you make the cube spin at the same speed on a slow laptop and a fast one?
5. Which job goes in which file: `index.html`, `styles.css`, `src/config.js`, `src/world/scene.js`, `src/main.js`?

**Turning it into a prompt.** Use your answers, in your own words. A good prompt says *what* you want and *how the code should be organised*, and asks the agent to stop at this step. Your prompt should mention:

- plain JavaScript **ES modules**, with Three.js loaded from a CDN through an **import map**, and no npm or build tools,
- the five files above and the job of each one,
- a canvas that fills the whole window and still fits when the window is resized,
- a sky colour, fog in the distance, and two lights,
- a spinning cube that uses `dt`, plus a limit on how big `dt` can get,
- "only build this step: no runner or moving track yet",
- "explain each function in simple words after you write it".

## 3. Build it with your coding agent

Your folder starts empty. A browser game needs:

- **`index.html`**: the page itself. It holds the `<canvas>` the game draws on.
- **`styles.css`**: how the page looks (here: make the canvas fill the screen).
- **`src/`**: your JavaScript, split into small files.

Each JavaScript file is an **ES module**: a file that can `export` things (like functions) and `import` things from other files. `<script type="module">` tells the browser to load files this way. An **import map** is a small list in `index.html` that says "when code asks for `'three'`, fetch it from this web address". That's how you use Three.js without downloading anything.

| File | New or changed | What it does |
|---|---|---|
| `index.html` | New | The page: a `<canvas id="game">`, the import map for `three`, and `<script type="module" src="src/main.js">` |
| `styles.css` | New | Makes `#game` fill the whole window with no scrollbars. (The checkpoint's file also has styles for menus used much later. You only need the first few rules.) |
| `src/config.js` | New | Settings: `TRACK_OFFSETS` (one track at x = 0) and `CAMERA_VIEW` (camera height, distance and lens width) |
| `src/world/scene.js` | New | The `renderer`, the `scene` with sky colour and fog, two lights, the `cameras`, plus `resize()` and `render()` |
| `src/main.js` | New | Adds the test cube and the ground, then runs the game loop `frame()` |

**Run it.** Modules don't load if you double-click `index.html`, so serve the folder instead. In a terminal, inside your project folder:

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765/ in Chrome.

**What you should see:** a sky-blue background, a grey strip of ground stretching away and fading into the sky, and a teal cube floating in the middle and tumbling slowly. When you resize the window, the picture still fills it and nothing looks stretched.

> **Stuck?** Open the checkpoint the same way (`cd learn/steps/01-hello-3d`, then `python3 -m http.server 8765`) and compare it with yours, file by file. Press F12 (or Cmd+Option+J on a Mac) to see red error messages in the Console. If you're really stuck, copy the checkpoint folder and carry on from there. That's what it's for.

## 4. Read and explain

Answer these using the checkpoint code (or your own, if it matches).

1. Open `index.html` and find `<script type="importmap">`. When `scene.js` says `import * as THREE from 'three'`, where does the browser actually get Three.js from?
2. Open `src/world/scene.js`. Two lights are added to the scene. What are they called, and which one acts like the sun?
3. In `scene.js`, the camera is placed with `cam.position.set(ox, CAMERA_VIEW.y, CAMERA_VIEW.z)`. Look in `src/config.js`: what are the real x, y and z numbers? What point does `cam.lookAt` aim at?
4. In `src/main.js`, find the line that works out `dt`. What does `(now - last) / 1000` turn into seconds? Why is it wrapped in `Math.min(0.05, ...)`?
5. Why does `main.js` write `cube.rotation.y += dt * 1.5` instead of `cube.rotation.y += 0.025`?
6. `cameras` in `scene.js` is made with `TRACK_OFFSETS.map(...)`. How many cameras are there right now, and why?

## 5. Tinker

Change one thing at a time. **Predict** what will happen, then save, reload and test. Change it back afterwards.

1. In `src/main.js`, change `cube.rotation.y += dt * 1.5` to `dt * 6`.
2. In `src/config.js`, change `CAMERA_VIEW`'s `y: 3.8` to `y: 15`.
3. In `src/world/scene.js`, change `new THREE.Fog(SKY, 45, 150)` to `new THREE.Fog(SKY, 5, 30)`.
4. In `scene.js`, change the `HemisphereLight` brightness `2.2` to `0`, and the sun's `2.4` to `0`.

## 6. Checkpoint ✓

- [ ] The page runs from `http://localhost:8765/`, with no red errors in the Console
- [ ] Sky-blue background, and the ground fades into the distance
- [ ] The cube spins smoothly
- [ ] Resizing the window keeps the picture full-screen and not stretched
- [ ] You can explain what `dt` is and why the cube's spin is multiplied by it
- [ ] You can name the job of each of your five files

**Next step:** you'll make the world endless, and the runner will never actually move forward!

## Words to know

- **Scene**: the 3D stage that holds every object, light and fog.
- **Camera**: the viewer's eye: where it stands and which way it looks.
- **Renderer**: turns the scene, as seen by the camera, into a picture on the canvas.
- **Mesh**: one visible object: a geometry (shape) plus a material (paint).
- **Frame**: one picture in the flipbook. Games draw about 60 a second.
- **Game loop**: the function that runs every frame: update, then draw.
- **dt (delta time)**: seconds since the last frame. Multiply speeds by it so every computer runs the game the same.
- **ES module / import map**: JavaScript files that import and export from each other / a list in the HTML saying where to download a library from.

<details>
<summary>Answer key (for teachers)</summary>

**Section 4**

1. From `https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js`. The import map maps the name `three` to that URL.
2. `HemisphereLight` (soft light from sky above and ground below, intensity 2.2) and `DirectionalLight`, stored in `sun` (intensity 2.4, placed at `(6, 12, 6)`). The directional one is the sun: its rays are parallel and come from one direction.
3. x = `ox` = 0 (from `TRACK_OFFSETS = [0]`), y = 3.8, z = 7.0. So the camera is above and behind the cube. It looks at `(ox, 1.3, -9)`: slightly down and into the distance.
4. `now` and `last` are in milliseconds, so dividing by 1000 gives seconds. `Math.min(0.05, ...)` caps a frame at 0.05 s. If you switch tabs and come back, the real gap could be several seconds, and everything would jump a huge amount in one frame. The cap stops that.
5. `0.025` per frame depends on the frame rate: a 120 fps screen would spin twice as fast as a 60 fps one. `dt * 1.5` means 1.5 radians per *second* on every computer.
6. One camera, because `TRACK_OFFSETS` has one entry (`[0]`). `.map` makes one camera per track. It's a list so more tracks (players) can be added later without rewriting this code.

**Section 5**

1. The cube spins four times faster around its vertical axis.
2. The camera rises high above the cube and looks steeply down at it and the ground. You see more ground and much less sky.
3. Fog starts 5 units from the camera and is total by 30. Most of the ground vanishes into sky colour, and the cube looks slightly washed out.
4. With no light, the Lambert materials go black: a black cube and black ground near the camera. The sky stays blue because the background isn't lit. Far ground still fades to sky-blue, because fog is added after lighting.
</details>
