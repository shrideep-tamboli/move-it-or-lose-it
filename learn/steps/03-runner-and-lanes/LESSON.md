# Step 3 · Runner and Lanes

> **You'll build:** a blocky runner who jogs on the spot and glides smoothly between three lanes when you press the arrow keys.  
> **Time:** about 60–90 minutes  
> **Starts from:** `learn/steps/02-endless-world/` (or your own step 2)  
> **Reference checkpoint:** `learn/steps/03-runner-and-lanes/`

## 1. Learn the idea

This step has three big ideas.

**1. Lanes are just a list of numbers.** `LANE_X = [-2.2, 0, 2.2]` gives the x position of the left, middle and right lanes. The runner remembers a lane *number* (0, 1 or 2), which is an **index** into that list.

```
lane number:    0        1        2
LANE_X:       -2.2       0       2.2
               ║        ║        ║
                        🏃
```

**2. State vs visuals.** Picture a cricket match. The scorer writes the real score in a notebook: that's the **state**. The big screen copies it so the crowd can see it: that's the **visuals**. The scorer never touches the screen, and the screen never decides the score.

Our game works the same way. The runner object in `game/runner.js` is the notebook: plain numbers like `lane` and `x`. The 3D model in `world/` is the big screen. Every frame, `updateView` copies the numbers onto the model. Why bother? The game rules stay simple and don't care about 3D. Later, the keyboard *and* your body (through the webcam) can both change the same numbers, and the picture just follows.

**3. Smooth movement with lerp.** If the runner teleported from lane to lane, it would look jerky. Instead, each frame it covers a *fraction* of the gap that's left:

```
x = x + (target − x) × (a fraction)
```

This is called **lerp** (short for "linear interpolation"). It's like eating half of the cake that's left each day. Big bites at first, then smaller and smaller ones. The runner moves fast at the start and slows down gently as it arrives. In our code the fraction is `dt × 13`, about 0.22 at 60 frames per second. So the gap shrinks to about 78% of itself every frame.

One more detail: the runner moves **one lane at a time**. If you press right twice quickly from the left lane, it goes through the middle lane rather than jumping straight over it. So the game keeps two numbers: `wantLane` (where you asked to go) and `lane` (the lane it's heading to now).

### Try it without a computer

**Lerp walk (10 minutes).** Use masking tape to mark three lanes on the floor, about a metre apart.

1. One student is the **state**. They hold a card with the lane number (0, 1 or 2) and change it when the class shouts "left!" or "right!".
2. Another student is the **model**. They stand in lane 1. On every clap, they move *half of the distance that's left* towards the lane on the card. No more, no less.
3. Notice: big steps first, then tiny shuffles. The model never decides where to go; it just follows the card. Try shouting "right, right!" from lane 0. Does the model pass through lane 1?

## 2. Design it in your own words

1. What numbers does the game need to remember about the runner to know where it is and where it's going?
2. What should happen if you press left while already in the left lane?
3. You press right twice, quickly, from the left lane. Describe exactly what the runner should do.
4. Write your smooth-movement rule in words. What happens if the computer is slow (big `dt`)?
5. Which code is *rules* (`src/game/`), which is *drawing* (`src/world/`), and which is *input* (`src/ui/`)?

**Turning it into a prompt.** Describe the behaviour first, then the file layout. Your prompt should mention:

- a runner built from simple boxes (a head, a cap, a backpack, arms and legs that swing as it runs), with its colours in `src/config.js`,
- a runner *state* object (lane, wanted lane, x) in `src/game/runner.js`, and a small `game` object (state and speed) in `src/game/state.js`,
- that rules must not touch 3D objects: a separate view file copies the state onto the model every frame,
- arrow keys and A/D change lanes, holding a key does *not* repeat, and the page must not scroll,
- moving one lane at a time, with smooth gliding that uses `dt`,
- a camera that follows the runner sideways a little,
- that the world speed now comes from the `game` object,
- "no jumping yet" and "explain each function".

## 3. Build it with your coding agent

| File | New or changed | What it does |
|---|---|---|
| `index.html` | Changed | Only the `<title>` |
| `src/config.js` | Changed | Adds `MODEL_COLORS` (hoodie, sleeve, cap and bag colours) |
| `src/game/state.js` | New | The shared `game` object (`state: 'playing'`, distance `d`, `speed`) and `controlsActive()` |
| `src/game/runner.js` | New | The `runners` list (each with `lane`, `wantLane`, `x`, `y` …), the action `moveLane()`, `updateRunner()`, and a placeholder `isDucking()` |
| `src/ui/input.js` | New | `setupInput()`: listens for key presses and calls `moveLane()` |
| `src/world/runnerModel.js` | New | `buildRunnerModel()` makes the blocky character and its shadow. `animateRunnerModel()` positions it and swings its arms and legs. |
| `src/world/view.js` | New | `updateView(dt)`: copies each runner's state onto its model and moves the chase camera |
| `src/main.js` | Changed | Calls `setupInput()`. Each frame: `updateRunner` → `scrollWorld(game.speed * dt)` → `updateView` → `render`. Also exposes `window.__bodyRush` for poking around in the Console. |

> **Note:** the checkpoint's `animateRunnerModel` already has extra branches (crashed, celebrating, in the air, rolling) that later steps use. Your agent's version can be simpler. That's fine.

**Run it:** run `python3 -m http.server 8765` in your project folder and open http://localhost:8765/.

**What you should see:** a blocky runner with a teal hoodie, orange cap and pink backpack, jogging on the middle lane with a soft shadow underneath. Press ← / → (or A / D): the runner glides to the next lane, leaning into the move, and the camera follows part of the way. Holding a key moves only one lane.

> **Stuck?** Compare with `learn/steps/03-runner-and-lanes/`. Check the Console (F12) for errors. Type `__bodyRush.runners[0]` in the Console to see the runner's numbers live. If you're really stuck, copy the checkpoint folder and carry on from there.

## 4. Read and explain

1. Open `src/game/runner.js` and look at the object made inside `runners`. What's the difference between `lane`, `wantLane` and `x`?
2. `moveLane` uses `clamp(r.wantLane + delta, 0, 2)`. What happens if you press left while `wantLane` is already 0? Why is that important for a list with only three entries?
3. In `updateRunner`, find `r.x += (LANE_X[r.lane] - r.x) * Math.min(1, dt * 13);`. If `r.x` is 0, the target is 2.2 and `dt * 13` is about 0.22, roughly how far does the runner move this frame? Why does it slow down as it gets close?
4. Open `src/world/runnerModel.js` and find `animateRunnerModel`. Which line puts the 3D model where the runner's state says it is? Now look through `updateRunner` and `moveLane` in `runner.js`: does the rules file ever move the 3D model (`r.model`) itself?
5. In `src/ui/input.js`, what do `e.preventDefault()` and `if (e.repeat) return;` stop from happening?
6. In `src/world/view.js`, the camera aims for `targetX = r.ox + r.x * 0.55`. Why only 0.55, and not the runner's full x?

## 5. Tinker

Predict, test, then change it back.

1. In `src/game/runner.js`, change `Math.min(1, dt * 13)` to `Math.min(1, dt * 3)`. Then try `dt * 100`.
2. In `src/config.js`, change `LANE_X` from `[-2.2, 0, 2.2]` to `[-3.5, 0, 3.5]`. Look at the rails too!
3. In `updateRunner`, change `< 0.9` to `< 0.05`. Press right twice quickly from the left lane.
4. In `config.js`, change the `hoodie` colour in `MODEL_COLORS` from `0x18b6a4` to `0xff0000`.

## 6. Checkpoint ✓

- [ ] The runner jogs on the spot while the world scrolls past
- [ ] ← / → and A / D move one lane each, smoothly, never off the track
- [ ] Holding a key does not keep switching lanes, and the page doesn't scroll
- [ ] Two quick presses from an edge lane carry the runner across to the other edge
- [ ] You can explain state vs visuals, and point to the line that copies one onto the other
- [ ] You can explain the lerp line in your own words

**Next step:** you'll teach the runner to jump (with gravity!) and roll.

## Words to know

- **State**: the numbers that describe the game right now (lane, x, speed). It's the truth.
- **Visuals / model**: the 3D objects that *show* the state on screen.
- **Index**: a position in a list, counting from 0. Lane 0 is `LANE_X[0]`.
- **Lerp**: move a fraction of the remaining gap each frame, which gives a smooth glide.
- **Clamp**: keep a number between a minimum and a maximum.
- **Event**: a message from the browser, like "a key was pressed" (`keydown`).
- **Chase camera**: a camera that follows the player around.

<details>
<summary>Answer key (for teachers)</summary>

**Section 4**

1. `wantLane` is the lane the player asked for. `lane` is the lane the runner is heading to right now (it changes one step at a time towards `wantLane`). `x` is the actual sideways position in world units, which glides towards `LANE_X[lane]`.
2. `clamp` keeps it between 0 and 2, so it stays 0. Without it, `wantLane` could become -1 or 3, and `LANE_X[-1]` is `undefined`, so the maths breaks (x becomes `NaN` and the runner disappears).
3. (2.2 − 0) × 0.22 ≈ 0.48 units. Each frame it moves a fraction of the *remaining* gap. As the gap shrinks, so does each step, which makes a smooth slow-down.
4. `root.position.set(r.ox + r.x, r.y, 0);`. No: `runner.js` only changes numbers (`lane`, `wantLane`, `x`). It never moves a 3D object. That keeps the rules independent of the graphics.
5. `preventDefault()` stops the arrow keys from scrolling the web page. `e.repeat` is true for the automatic repeats the browser sends while a key is held down. Ignoring them means one press = one lane.
6. If the camera followed fully, the runner would always be dead centre, and lane changes would hardly be visible. Following 55% keeps the view near the track while still showing the runner move. (It is also smoothed: `Math.min(1, dt * 6)` is another lerp.)

**Section 5**

1. `dt * 3`: lane changes become slow and floaty. `dt * 100`: `Math.min` caps the fraction at 1, so the runner teleports instantly between lanes and looks jerky.
2. The runner moves further sideways, *and* the painted rails and sleepers move too, because `trackTex` in `textures.js` draws the rails at the `LANE_X` positions.
3. From the left lane, the runner now glides almost all the way into the middle lane and pauses briefly (about a quarter of a second) before carrying on to the right lane. With 0.9 it switches target as soon as it is near the middle, so it passes through smoothly.
4. The runner's hoodie turns red. (The sleeves use `sleeve`, so they stay teal-green.)
</details>
