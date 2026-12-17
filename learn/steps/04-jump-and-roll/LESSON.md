# Step 4 · Jump and Roll

> **You'll build:** a runner who jumps in a smooth arc pulled down by gravity, and can roll into a small ball, even slamming down from mid-air.  
> **Time:** about 60–90 minutes  
> **Starts from:** `learn/steps/03-runner-and-lanes/` (or your own step 3)  
> **Reference checkpoint:** `learn/steps/04-jump-and-roll/`

## 1. Learn the idea

Throw a ball straight up. It shoots up fast, slows down, stops for a moment at the top, then falls faster and faster. Games copy this with just two numbers:

- **position** `y`: how high the runner is,
- **velocity** `vy`: how fast `y` is changing, and in which direction (positive = going up).

Every frame, two small rules run:

```
vy = vy − GRAVITY × dt     gravity changes the velocity
y  = y  + vy × dt          velocity changes the position
```

To jump, we just set `vy` to a big upward number (`JUMP_V = 9.2`). **Gravity** (`GRAVITY = 25`) then eats away at it every frame. The runner rises, slows, and comes back down in a smooth curve. Nobody had to draw that curve. It falls out of the two rules!

```
 y
1.7 |         .  '  .
    |      '           '
    |    '               '
  0 |__'___________________'___ time
    0       ≈ 0.37 s       ≈ 0.74 s
```

There's one more rule: **the ground**. If `y` goes below 0, put it back to 0 and set `vy` to 0. Otherwise the runner would fall through the floor forever.

**Jump buffer.** Players often press jump a tiny bit *before* they land. If the game ignored that press, it would feel broken. So instead of jumping straight away, `jump()` sets a small timer, `jumpBuffer = 0.18` seconds. While the timer is running, the game checks every frame: "on the ground yet? Then jump!" It's like a waiter who remembers your order for a moment even though the kitchen is busy.

**Rolling.** `roll()` starts another timer, `rollT = 0.7` seconds. While it's running, `isDucking(r)` says `true`, and the model curls into a small spinning ball, about 60% of its normal size. Being shorter is the whole point: later, it's how you'll fit under gates. Roll while you're in the air and the runner slams down fast.

### Try it without a computer

**Gravity on graph paper (10 minutes).** Work in pairs with a table and squared paper. Start with `y = 0` and `vy = 6`, and use gravity = 2. Each "tick", follow the code's order:

1. `vy = vy − 2`
2. `y = y + vy`
3. If `y` is 0 or below, set `y = 0` and `vy = 0`: you've landed.

| tick | vy | y |
|---|---|---|
| 0 | 6 | 0 |
| 1 | 4 | 4 |
| 2 | … | … |

Fill in the table until you land, and plot `y` against tick. You've drawn a jump arc! Try `vy = 8`, or gravity = 1. What changes?

## 2. Design it in your own words

1. What new numbers does each runner need to remember to jump and roll?
2. Write the rules for one frame, in order: what happens to `vy`, to `y`, and at the ground?
3. What should happen if you press jump while already in the air? What if you press it a split second before landing?
4. How long should a roll last? What should happen if you roll in mid-air, or jump during a roll?
5. Which file gets the new numbers, which gets the jump and roll rules, and which gets the new keys?

**Turning it into a prompt.** Describe the feel you want, then the rules. Your prompt should mention:

- `JUMP_V` and `GRAVITY` as settings in `src/config.js`,
- new runner fields (vertical speed, a roll timer, a jump-buffer timer) in `src/game/runner.js`,
- two new *actions*, `jump(r)` and `roll(r)`, that only work while controls are active,
- the order of the physics: gravity changes speed, speed changes height, then the ground check,
- no double-jumping, a short jump buffer, and rolling in mid-air making you drop fast,
- `isDucking(r)` returning true while rolling, so the model curls into a ball,
- ↑ / W / Space to jump, ↓ / S to roll, in `src/ui/input.js`,
- "only change what this step needs" and "explain each line of the physics".

## 3. Build it with your coding agent

| File | New or changed | What it does |
|---|---|---|
| `index.html` | Changed | Only the `<title>` |
| `src/config.js` | Changed | Adds `JUMP_V` (9.2, take-off speed) and `GRAVITY` (25) |
| `src/game/runner.js` | Changed | New runner fields `vy`, `rollT`, `poseDuck` and `jumpBuffer`; new actions `jump()` and `roll()`; a real `isDucking()`; gravity, ground and timers added to `updateRunner()` |
| `src/ui/input.js` | Changed | ↑ / W / Space call `jump()`, and ↓ / S call `roll()` |

Not changed: everything else. In the checkpoint, `src/world/runnerModel.js` and `src/world/view.js` already had the in-air pose, the rolling ball and the camera rising with `r.y` from step 3. **If your own step-3 model doesn't have these yet**, also ask your agent to make `animateRunnerModel` tuck the legs in the air and curl into a spinning ball when `ducking` is true.

**Run it:** run `python3 -m http.server 8765` in your project folder and open http://localhost:8765/.

**What you should see:** press ↑, W or Space and the runner jumps in a smooth arc, legs tucked and arms up. The shadow shrinks while you're high, and the camera lifts slightly. Press ↓ or S and the runner curls into a small spinning ball for a moment, then stands up again. Press ↓ in mid-air and the runner drops straight down. You can still change lanes while jumping.

> **Stuck?** Compare with `learn/steps/04-jump-and-roll/`. In the Console (F12), type `__bodyRush.runners[0]` right after a jump to check `y` and `vy`. If you're really stuck, copy the checkpoint folder and carry on from there.

## 4. Read and explain

1. Open `src/game/runner.js` and find `updateRunner`. Which line changes the speed, and which line changes the height? Which one is gravity?
2. Which line stops the runner from falling through the ground? What would happen without it?
3. `jump(r)` never touches `r.vy`. So what does it actually do, and where does the real jump happen?
4. Why can't you jump again while you're in the air? Point to the exact condition.
5. In `roll(r)`, find `r.vy = Math.min(r.vy, -16)`. What does `Math.min` pick here? Why not just write `r.vy = -16`?
6. Follow `isDucking(r)`: `src/world/view.js` passes it to `animateRunnerModel` as `ducking`. In `src/world/runnerModel.js`, what happens to `pivot.scale` and `pivot.position.y` while ducking? Why does that matter for the game later?

## 5. Tinker

Predict, test, then change it back.

1. In `src/config.js`, change `GRAVITY` from `25` to `10`.
2. In `config.js`, change `JUMP_V` from `9.2` to `12` (with `GRAVITY` back at 25).
3. In `src/game/runner.js`, in `jump()`, change `r.jumpBuffer = 0.18` to `1`. Press jump once while you're in the air.
4. In `roll()`, change `r.rollT = 0.7` to `2.5`. Then roll, and press jump while still rolling.

## 6. Checkpoint ✓

- [ ] ↑ / W / Space make a smooth jump, and you always land back on the ground
- [ ] You can't double-jump in mid-air
- [ ] Pressing jump just before landing still jumps again straight away
- [ ] ↓ / S roll into a small ball for a short time, then stand up
- [ ] Rolling in mid-air drops you down fast
- [ ] Lanes still work, even while jumping
- [ ] You can explain "velocity changes position, gravity changes velocity"

**Next step:** you'll give the runner something to jump over and roll under: obstacles!

## Words to know

- **Position**: where something is. Here `y` is the height above the ground.
- **Velocity**: how fast the position changes, and in which direction (`vy`, up is positive).
- **Gravity**: a steady pull that keeps lowering the upward velocity.
- **Physics step**: the small set of rules run every frame to move things realistically.
- **Timer**: a number of seconds that counts down by `dt` each frame (`rollT`, `jumpBuffer`).
- **Jump buffer**: remembering a jump press for a short time so early presses still count.
- **Action**: a function like `jump(r)` or `roll(r)` that *asks* for something to happen. The physics decides when it really does.

<details>
<summary>Answer key (for teachers)</summary>

**Section 4**

1. `r.vy -= GRAVITY * dt;` changes the speed, and this is gravity. `r.y += r.vy * dt;` changes the height. The order matches the comment: "velocity changes position, gravity changes velocity".
2. `if (r.y <= 0) { r.y = 0; r.vy = 0; }`. Without it, `vy` would keep getting more negative and the runner would sink through the track forever.
3. It sets `r.jumpBuffer = 0.18` (if `controlsActive()`). In `updateRunner`, while `jumpBuffer > 0` it counts down, and as soon as `r.y <= 0.0001` (on the ground) it sets `r.vy = JUMP_V`, cancels any roll (`r.rollT = 0`) and clears the buffer.
4. `if (r.y <= 0.0001)`: the jump only starts from the ground. In the air the buffer just counts down and expires (unless you land within 0.18 s).
5. `Math.min` picks the more negative number, the faster *downward* speed. If you're already falling faster than 16, it keeps that and doesn't slow you down. If you're going up or falling slowly, it forces a fast drop.
6. While ducking, `pivot.position.y = 0.42` (instead of 0.9), `pivot.scale.setScalar(0.6)` (60% size), and `pivot.rotation.x` keeps spinning via `r.spin`. The runner becomes much shorter. In this step there is nothing to roll under yet. Later, the game will check `isDucking(r)` to decide whether you fit under obstacles.

**Section 5**

(Rough maths: peak height ≈ JUMP_V² ÷ (2 × GRAVITY); air time ≈ 2 × JUMP_V ÷ GRAVITY. Now: ≈ 1.7 units high, ≈ 0.74 s in the air.)

1. A floaty "moon jump": about 4.2 units high and about 1.8 s in the air.
2. A higher, slightly longer jump: about 2.9 units high and about 1 s in the air. The camera rises more too (`CAMERA_VIEW.yFollow`).
3. A press at any point in the jump is remembered until you land (the whole jump only lasts about 0.74 s), so the runner bounces straight back up: bunny-hopping. With 0.18, only presses in the last 0.18 s before landing count.
4. The ball lasts 2.5 s. Pressing jump during the roll cancels it: `updateRunner` sets `r.rollT = 0` when the jump starts, so the runner uncurls and jumps.
</details>
