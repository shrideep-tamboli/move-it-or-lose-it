# Step 5 · Obstacles and Coins

> **You'll build:** trains, hurdles, gates and lines of coins that appear on the track ahead of you forever, placed randomly but always fairly.  
> **Time:** about 60–90 minutes  
> **Starts from:** `learn/steps/04-jump-and-roll/`  
> **Reference checkpoint:** `learn/steps/05-obstacles/`

## 1. Learn the idea

An endless runner can't have a level designer drawing every metre by hand. The track never ends! So the computer builds the course itself, a little at a time, just ahead of you. This is called **procedural generation**: a set of rules plus some **randomness** makes the level while you play.

Think of a person laying railway track in front of a moving train. They don't build the whole line first. They stay about 170 metres ahead, laying one piece at a time. Behind the train, someone picks up the old pieces so they don't pile up forever.

Our game works the same way. Every obstacle and coin gets a **distance along the track**, called `s`. The runner's own distance is `game.d`. So a thing is `s - game.d` metres ahead of you. Each frame, `game.d` grows, so everything gets closer.

```
  you (game.d = 100)                                  VIEW_AHEAD
      |----------------------------------------------------|
      R      hurdle(s=130)      train(s=160)      gate(s=250)
  <-- thrown away when s is far behind you      new rows added out here -->
```

Pure randomness can be cruel. If trains landed in all three lanes at once, you couldn't escape, no matter how good you are. That isn't hard, it's just unfair. So we add **fairness rules**: limits the random choices must obey. The big one is that trains in different lanes never overlap, so there is always a lane you can reach. (The only exception is a "wall" of two trains side by side, which leaves the third lane free.)

Finally, we do **cleanup**. Every obstacle uses memory and takes time to draw. Once you've run past it, it's useless, so we delete it. Without cleanup, the game would slowly get slower and slower.

In this step you are a **ghost**: you run straight through everything. Crashing comes next step. Getting the course right first makes crashes much easier to test.

### Try it without a computer

**Track builder (pairs, 10 minutes).** Draw three columns (left, middle, right lanes) down a long strip of paper. Make about 12 rows.

1. For each row, flip a coin: heads = 1 obstacle, tails = 2. Roll a die for each one: 1–2 train, 3–4 hurdle, 5–6 gate. Roll again for the lane.
2. Your partner moves a counter down the track. Hurdles need a jump and gates need a roll, but trains block the whole lane. Can they always get through?
3. Now add the fairness rule: *"If a row would put trains in every lane, swap one train for a hurdle."* Build a new strip. Is it fairer? Is it still surprising?
4. Bonus: cover all but 3 rows with a sheet of paper and slide it down as the runner moves. Tear off rows the runner has passed. That's `VIEW_AHEAD` and `cleanup`!

## 2. Design it in your own words

Write your answers before you open the agent.

1. What information does the game need to remember about **one** obstacle so it can draw it in the right place? (Think: what kind, which lane, how far along, how long.)
2. When should a new row of obstacles be made? When should an old one be thrown away? Describe both in terms of the runner's distance.
3. Write down at least two fairness rules in plain English. For each one, describe the unfair situation it prevents.
4. The game gets faster over time. What should change about the course as it speeds up, so it stays possible?
5. Where should the *rules* for placing obstacles live, and where should their *3D models* live? (Hint: look at the `game/` and `world/` folders.)

**Turning it into a prompt.** Use your answers as the main part of your prompt. Tell the agent you're on step 5 and describe the behaviour, not the code. A good prompt for this step mentions:

- three obstacle types (train, hurdle, gate) in three lanes, plus lines of coins, generated a set distance ahead
- that every object has a distance `s` along the track and the runner's distance is `game.d`
- your fairness rules, in your own words
- deleting objects (and their 3D models) once they're behind the runner
- the game slowly speeding up to a maximum speed
- a new file for the course rules and a new file for the 3D models
- "No crashes or coin collecting yet. The runner passes through everything."
- "Explain each new function in two or three sentences."

## 3. Build it with your coding agent

These are the files that should be new or changed compared with step 4:

| File | New or changed | What it does |
|---|---|---|
| `src/game/course.js` | **New** | The course: list of obstacles and coins, `makeRow`, fairness checks, `spawn`, `cleanup`, `resetCourse`, `updateCourseMeshes` |
| `src/world/meshes.js` | **New** | 3D models for hurdles, gates, trains and coins (`buildObstacleMesh`, `buildCoinMesh`, `removeMesh`) |
| `src/world/textures.js` | Changed | Adds painted textures: red and white `stripeTex` for hurdles, `gateTex` ("▼ DUCK ▼"), and `trainMaterials` |
| `src/config.js` | Changed | Adds `MAX_SPEED`, `ACCEL`, `VIEW_AHEAD`, and the runner's size (`PLAYER_H`, `PLAYER_D` and friends) |
| `src/main.js` | Changed | Each frame: speed up, add to `game.d`, call `spawn()` and `cleanup()` |
| `src/game/runner.js` | Changed | Won't let you switch lanes into a train that's right beside you (`trainBeside`) |
| `src/world/view.js` | Changed | Calls `updateCourseMeshes(dt)` so the 3D models follow the course |
| `index.html` | Changed | New page title only |

**Run it.** In your project folder, run `python3 -m http.server 8765` and open http://localhost:8765/ in Chrome. You should see:

- the first obstacles appear about 45 m ahead, then keep coming forever
- coloured trains, red and white hurdles, and yellow and black "DUCK" gates
- spinning gold coins: in a line, in an arc over hurdles, or low down under gates
- the game slowly getting faster
- your runner passing straight through everything, like a ghost
- if a train is right beside you, you can't step into its lane

> **Stuck?** Compare your files with `learn/steps/05-obstacles/`, one file at a time. Ask your agent: "What's different between my `course.js` and this one, and why?" If you're really stuck, copy the whole checkpoint folder and carry on from there. That's what it's for.

## 4. Read and explain

Answer these in writing, using the checkpoint code (or your own, if it matches).

1. Open `src/game/course.js` and find `addObstacle`. List everything stored in the object `o`. An obstacle has `s = 300` and `game.d` is `250`. How far ahead of the runner is it?
2. Find `updateCourseMeshes`. An obstacle's `s` never changes, yet it moves towards you on screen. Which variable in the line `game.d - o.s - o.len / 2` makes that happen, and why?
3. Find `trainConflict`. What do the `+ 12` and `- 12` do? Explain how this function makes sure there's always a lane without a train.
4. In `makeRow`, what is `difficulty` when `game.speed` is `START_SPEED`? What about when it's `MAX_SPEED`? Use it to work out the chance of a "wall of two trains" at the start and at top speed.
5. Find `spawn()`. Why does it use `while` instead of `if`? How far apart are rows at the starting speed of 12?
6. Find `cleanup()`. What happens to an obstacle once `o.s + o.len < game.d - 14`? What would slowly go wrong if this function didn't exist?

## 5. Tinker

Change one thing at a time. **Predict** what will happen, write your prediction down, then test it. Change it back afterwards.

1. In `src/config.js`, change `VIEW_AHEAD` from `170` to `40`.
2. In `src/config.js`, change `ACCEL` from `0.11` to `2`. Watch the gaps between rows and how many trains you see.
3. In `src/game/course.js`, inside `cleanup()`, change `game.d - 14` to `game.d + 30`.
4. In `src/game/course.js`, inside `makeRow`, change `r < 0.38 ? 'train'` to `r < 0.9 ? 'train'`. Do you get almost only trains? Why not?

Bonus: while the game runs, open the console (View → Developer → JavaScript Console) and type `__bodyRush.course.obstacles.length` a few times. Does the number keep growing?

## 6. Checkpoint ✓

- [ ] Trains, hurdles and gates appear in random lanes and never stop coming
- [ ] Coins appear in lines, in arcs over hurdles and low under gates, and they spin
- [ ] There is never a train in all three lanes at once
- [ ] The game slowly speeds up
- [ ] You run through obstacles without crashing (ghost mode)
- [ ] You can't switch lanes into a train right beside you
- [ ] `__bodyRush.course.obstacles.length` stays small, even after a long run
- [ ] I can explain what `s`, `game.d` and `VIEW_AHEAD` mean

**Next step:** obstacles become solid. You'll crash into them, collect coins and score points.

## Words to know

- **Procedural generation:** the computer builds the level with rules and randomness, instead of a person drawing it.
- **Randomness:** choices made by chance, like rolling a die (`Math.random()` in code).
- **Fairness rule:** a limit on random choices so the player always has a way through.
- **Distance along the track (`s`):** how far from the start something is. The runner's distance is `game.d`.
- **Spawn:** create a new object in the game.
- **Cleanup:** deleting objects you no longer need so the game stays fast.
- **Difficulty:** a number from 0 to 1 that rises with speed and makes rows harder.

<details>
<summary>Answer key (for teachers)</summary>

**Section 4**

1. `type`, `lane`, `s`, `len`, `color`, `y0`, `y1` (and then `meshes`, one 3D copy per track). It is `300 - 250 = 50` units ahead. `y0`/`y1` come from the `HEIGHTS` table and are used for collisions next step.
2. `game.d`. It grows every frame in `main.js` (`game.d += dz`), so `game.d - o.s` creeps towards 0 and the model's z moves from far in front (negative) towards the runner. The world moves, not the runner.
3. They add a 12-unit safety margin. A new train is rejected if any train in a *different* lane comes within 12 units before or after it. So trains in different lanes never overlap, and you get time to switch lanes. The exception is the "wall": both trains are checked together and placed side by side, which leaves the third lane free.
4. `(12 - 12) / (26 - 12) = 0` at the start, and `1` at `MAX_SPEED`. The wall chance is `0.12 + 0.18 * difficulty`: 12% at the start and 30% at top speed.
5. The loop has to keep adding rows until the course reaches `game.d + VIEW_AHEAD`. At the start, that takes several rows, and `if` would only add one per frame. Spacing is `Math.max(17, game.speed * 1.35) + rand(0, 12)`. At speed 12, `12 * 1.35 = 16.2`, so the gap is 17 plus a random 0–12, which is 17 to 29 units.
6. Its meshes are removed from the scene (`removeMesh`) and it is filtered out of `course.obstacles`. Without cleanup, the lists and the scene would grow forever. Every frame would loop over more and more objects, the game would get slower, and memory use would keep growing.

**Section 5**

1. Obstacles pop into existence only 40 units ahead. You see them appear suddenly instead of coming from the distance. That's why `VIEW_AHEAD` is large.
2. Speed reaches `MAX_SPEED` (26) in about 7 seconds instead of about 2 minutes. Rows get further apart (the spacing grows with speed), and walls and double obstacles get more common because `difficulty` reaches 1 quickly.
3. Obstacles vanish 30 units *before* you reach them. That shows cleanup must only delete things that are behind you.
4. You get more trains, but nowhere near 90%. Whenever a train would break the fairness rule (`trainConflict`), the code swaps it for a hurdle or gate. The fairness rule wins over randomness.

Bonus: the number goes up and down but stays small (usually well under 20) however long you run, because `cleanup()` removes old ones as `spawn()` adds new ones.
</details>
