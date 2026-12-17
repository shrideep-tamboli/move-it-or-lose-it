# Step 6 · Crashes, Coins and Score

> **You'll build:** obstacles that knock you over, coins you can collect, a score on screen, and sound effects made by code.  
> **Time:** about 60–90 minutes  
> **Starts from:** `learn/steps/05-obstacles/`  
> **Reference checkpoint:** `learn/steps/06-crashes-and-coins/`

## 1. Learn the idea

How does a computer know two things have "touched"? It can't see the picture like you do. It only knows numbers: where things are and how big they are.

The trick is to imagine an invisible cardboard box around everything. There's one around the runner and one around each obstacle. This is a **bounding box**. Our boxes are never tilted. Their edges always line up with the x, y and z directions, so they're called **axis-aligned bounding boxes** (AABB for short).

Two boxes overlap only if they overlap in **all three directions at once**:

```
 along the track (z):  runner  [===]           are they level with each other?
                       train      [=========]
 sideways (x):         same lane?  (closer than LANE_HIT)
 up/down (y):          runner  0 ──────── 1.8   (standing)
                       gate        1.3 ───────── 2.7    ← overlap = crash!
                       runner  0 ── 0.85        (rolling: no overlap = safe)
```

If even one direction has a gap, there's no crash. That's how jumping and rolling work. A jump lifts your box above a hurdle's top (`y1`). Rolling makes your box **shorter**, so it fits under a gate's bottom (`y0`). We don't need a special rule for each move. It all falls out of the same three checks!

Think of two people on a staircase. They only bump into each other if they're on the same step, at the same spot along the step, *and* at the same height. Miss any one and they pass by.

Coins use the same idea with a small box around each coin. When you touch one, we mark it **taken**, add it to your coins and play a sound.

The **score** is simple: 1 point per metre you run, plus 10 per coin.

Sound effects don't need audio files. The browser has a built-in synthesiser called the **Web Audio API**. We make a tone that slides from one pitch to another and fades out. High and rising sounds happy (a coin). Low and falling sounds bad (a crash). Browsers only allow sound after you press a key or click, so the first key press "unlocks" audio.

### Try it without a computer

**Box overlap with paper (pairs, 10 minutes).** On squared paper, draw a side view: a ground line, and height marked 0 to 3 up the side. Cut out three rectangles, all 1 square wide:

- runner standing: 1.8 squares tall
- runner rolling: 0.85 squares tall (a bit less than 1)
- gate: a bar from 1.3 up to 2.7, so it floats above the ground

Slide each runner shape along the ground under the gate. Which one overlaps? Now cut a hurdle (0 to 0.95) and lift the standing runner up to show a jump. How high must the bottom of the runner be to clear it? Finally, write the rule in one sentence: *"Two bars overlap when…"* (Hint: compare the bottom of one with the top of the other, both ways round.)

## 2. Design it in your own words

Write your answers before you open the agent.

1. What numbers do you need to know about the runner and about an obstacle to decide if they overlap? List them for each direction (along the track, sideways, up/down).
2. Why can you roll under a gate but not under a train? Answer with heights, not code.
3. What should happen, step by step, at the moment you crash? What about one second later?
4. A coin has been collected. What should happen to it so it can't be collected twice? Should it still be drawn?
5. How should the score be worked out? Where on screen should it appear?

**Turning it into a prompt.** Turn your answers into a description for the agent. Say you're on step 6. A good prompt for this step mentions:

- box-overlap checks in three directions, and that ducking uses a shorter height (`DUCK_H`) than standing (`PLAYER_H`)
- that each obstacle already has a bottom and top height (`y0`, `y1`) from step 5
- coin pickup, a coin counter and a score (your formula)
- what happens on a crash: the world stops, a short pause, then a "Crashed!" card, and Space to run again
- simple sounds made with Web Audio (no sound files), unlocked by the first key press
- separate files for collisions, the game rules, sound, and the on-screen numbers
- "Only this step: no countdown, pause or saved best score yet."
- "Explain each function in two or three sentences."

## 3. Build it with your coding agent

These are the files that should be new or changed compared with step 5:

| File | New or changed | What it does |
|---|---|---|
| `src/game/collisions.js` | **New** | `hitsObstacle` (three-direction box test) and `collectCoins` |
| `src/game/game.js` | **New** | The run itself: `resetRun`, `startRun`, `primaryAction`, `crash`, and `update(dt)`, called every frame |
| `src/audio.js` | **New** | `unlockAudio`, the `tone` synthesiser and the `sfx` sound effects |
| `src/ui/hud.js` | **New** | `updateHud`: writes the score and coins into the page |
| `src/ui/dom.js` | **New** | `showCard` / `hideCard` for message cards (also small helpers used in later steps) |
| `src/game/runner.js` | Changed | Adds `coins`, `resetRunner`, sounds on jump and roll; controls only work while `controlsActive()` |
| `src/game/state.js` | Changed | Game starts in `'menu'`; adds `score`, `crashT` and other fields |
| `src/ui/input.js` | Changed | Space/Enter calls `primaryAction`; any key calls `unlockAudio` |
| `src/main.js` | Changed | The loop now calls `update(dt)` from `game.js`, then `updateHud()` |
| `index.html` | Changed | Adds the SCORE and COINS boxes (`.hud`), `#overlay` for cards, and `#toast` |

**Run it.** In your project folder, run `python3 -m http.server 8765` and open http://localhost:8765/ in Chrome. You should see:

- a card that says **Press Space to start running**
- Space starts the run straight away (there's no countdown yet)
- SCORE and COINS in the top-left corner, counting up
- coins disappearing with a "bling" when you touch them
- jumping over hurdles and rolling under gates keeps you safe
- hitting anything knocks you over, shakes the camera and plays a crash sound
- about a second later, a **Crashed!** card with your score and coins. Space runs again.

> **Stuck?** Compare your files with `learn/steps/06-crashes-and-coins/`, one at a time. Start with `collisions.js`, since most bugs live there. If you're really stuck, copy the checkpoint folder and carry on.

## 4. Read and explain

1. Open `src/game/collisions.js` and find `hitsObstacle`. It has three `continue` lines. What does each one check? Which one lets you roll under a gate?
2. In `src/game/course.js`, the `HEIGHTS` table says a train goes from `0` to `3.1`. Using `JUMP_V` and `GRAVITY` in `src/config.js`, explain why you can never jump over a train. (Hint: the highest a jump goes is about `JUMP_V × JUMP_V ÷ (2 × GRAVITY)`.)
3. In `collectCoins`, why is it `c.taken[r.i]` instead of just deleting the coin? Find the line in `updateCourseMeshes` (in `course.js`) that uses `taken` to hide the coin.
4. Open `src/game/game.js` and find `update`. Why are coins only collected in the `else` after `if (crashed.length) crash(crashed)`? What is the score after running 500 m with 12 coins?
5. Find `crash()` and the `game.state === 'crashed'` block. What happens to the runner at the moment of the crash? Why wait until `game.crashT > 1.2` before showing the card?
6. Open `src/audio.js`. What do `f0` and `f1` mean in `tone`? Why do we call `unlockAudio()` from the keyboard handler instead of when the page loads?

## 5. Tinker

Predict first, then test. Change it back afterwards.

1. In `src/config.js`, change `DUCK_H` from `0.85` to `1.5`. Try rolling under a gate.
2. In `src/config.js`, change `JUMP_V` from `9.2` to `6`. Try jumping a hurdle.
3. In `src/config.js`, change `LANE_HIT = PLAYER_W / 2 + 0.75` to `PLAYER_W / 2 + 2.0`. Run beside an obstacle in the next lane.
4. In `src/audio.js`, change the jump sound from `tone(320, 760, …)` to `tone(760, 320, …)`. How does the jump feel now?

## 6. Checkpoint ✓

- [ ] Running into a train, hurdle or gate makes you crash
- [ ] Jumping clears hurdles, and rolling gets you under gates
- [ ] You can't jump over or roll under a train
- [ ] Coins disappear when touched, and the coin counter goes up
- [ ] The score goes up as you run, plus 10 per coin
- [ ] Jump, roll, coin and crash all make a sound
- [ ] After a crash, a card shows your score, and Space starts a new run
- [ ] I can explain the three checks in `hitsObstacle`

**Next step:** a proper game flow with a menu, a 3-2-1 countdown, pause and a saved best score.

## Words to know

- **Collision:** when two things in the game touch.
- **Bounding box:** an invisible box around an object, used to check for collisions.
- **Axis-aligned:** the box's edges line up with x, y and z. It's never tilted.
- **Overlap:** two ranges share some space, like 0–1.8 and 1.3–2.7.
- **Score:** a number that shows how well you did (here, metres plus 10 per coin).
- **Synthesiser:** something that makes sound from maths instead of recordings.
- **Web Audio API:** the browser's built-in tool for making and playing sounds.
- **HUD (heads-up display):** the numbers drawn on top of the game.

<details>
<summary>Answer key (for teachers)</summary>

**Section 4**

1. (a) `game.d + PLAYER_D / 2 <= o.s || game.d - PLAYER_D / 2 >= o.s + o.len`: not level with it along the track. (b) `Math.abs(r.x - LANE_X[o.lane]) >= LANE_HIT`: in a different lane. (c) `r.y >= o.y1 || r.y + height <= o.y0`: jumped over it, or passed under it. The rolling one is `r.y + height <= o.y0`: rolling gives `height = DUCK_H = 0.85`, which is below the gate's `y0` of 1.3. Standing (1.8) is not.
2. Peak height ≈ `9.2 × 9.2 ÷ 50 ≈ 1.7`, far less than the train's top of 3.1. And the train starts at 0, so you can't go under it either. The only way past is to change lanes.
3. There's one coin object but one 3D copy per player's track (for the 2-player mode later). `taken` remembers who took it, and the coin isn't counted twice. The line is `m.visible = !c.taken[t];`, which hides the model instead of deleting it. `cleanup()` deletes it later, once it's behind you.
4. If you crashed this frame, you shouldn't also collect a coin in the same instant. The run is over. Score is `Math.floor(500) + 12 * 10 = 620`.
5. `game.state = 'crashed'`. The runner is marked `crashed`, given a small upward kick (`r.vy = 5`), its roll is cancelled, and the camera shakes (`r.shake = 0.6`). A crash sound plays. The 1.2 s wait lets the fall animation play, so the player sees what happened before the card covers the screen.
6. `f0` is the starting pitch in hertz and `f1` is the end pitch. The tone slides from one to the other. Browsers block sound until the user interacts with the page (so websites can't blast noise at you). Creating or resuming the `AudioContext` must happen inside a key press or click.

**Section 5**

1. Rolling no longer helps: 1.5 is above the gate's bottom (1.3), so you crash.
2. Peak ≈ `36 ÷ 50 = 0.72`, below the hurdle's top (0.95), so every hurdle knocks you over.
3. `LANE_HIT` becomes 2.4, which is more than the 2.2 gap between lanes. Obstacles in the *next* lane now crash you. The boxes are too wide.
4. The pitch now falls instead of rising, so it sounds like landing or failing instead of a happy bounce. Rising pitch feels "up", falling feels "down".
</details>
