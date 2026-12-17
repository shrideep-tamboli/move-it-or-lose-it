# Step 11 · Body controls

> **You'll build:** the complete one-player game, played with your body: step sideways to change lane, hop to jump, squat to roll, and raise both hands to start.  
> **Time:** about 60–90 minutes  
> **Starts from:** `learn/steps/10-calibration/` (or your own step 10 project)  
> **Reference checkpoint:** `learn/steps/11-body-controls/`

## 1. Learn the idea

You now have two numbers every frame: how far you've stepped sideways (**dx**) and how far your shoulders have risen (**rise**), both in shoulder-widths from your baseline. Turning those into game actions is called **gesture** detection. It sounds easy ("if rise > 0.2, jump!"), but real bodies are messy. Each action needs its own kind of rule.

**Lanes: where you stand is your lane.** The picture is split into three zones, like hopscotch squares. But if you stand right on a line, tiny jitters would flip you between lanes many times a second. The fix is **hysteresis**: you must step a bit *past* the line to change lane, but come back a bit *before* the line to return. A home heater does the same: it might switch on at 19 °C and off at 21 °C, so it doesn't click on and off all day.

```
dx:  −0.65    −0.45      0      +0.45    +0.65
  LEFT  │ (keep) │     MIDDLE     │ (keep) │  RIGHT
```

In the gaps marked "keep", you stay in whatever lane you were already in.

**Jump: fire once, then re-arm.** A doorbell rings once when you press it. You have to let go before it can ring again. Our jump is the same. When rise goes above `jumpT`, we jump once and set `jumpArmed` to false. Only when your shoulders come most of the way back down is it **re-armed**. This is called **edge-triggered**: it reacts to *crossing* the line, not to *being* above it.

**Duck: held.** A duck is different. Like holding a torch button, you roll for as long as you stay down.

**Ignoring the wrong moves.** Bodies do extra things. When you land a jump, your knees bend, which looks like a duck. When you stand up from a squat, your shoulders rise quickly, which looks like a jump. So we use **time windows**: no ducks for 0.65 s after a jump, and no jumps for 0.3 s after a duck.

**Drift.** People slowly shift their weight or slouch. While you're standing normally, the baseline creeps a tiny bit towards where you are now, so the lines follow you.

**Nice touches.** Raise both hands above your head for about a second to start, so you don't need to walk to the keyboard. If you leave the picture, the game pauses. **Sensitivity sliders** let each player tune the thresholds.

Finally, **playtesting**: the numbers in this step were chosen by playing, watching what went wrong and adjusting. You'll do the same.

Good design: the keyboard and your body both call the *same* runner actions in `runner.js`. The rest of the game doesn't care which one you used.

### Try it without a computer

**Human gesture detector (10 minutes, groups of three).** Put two strips of tape on the floor about 30 cm apart, as the boundary between the "middle" and "right" lanes.

1. **Hysteresis.** The *player* stands on the tape. The *detector* calls out "MIDDLE" or "RIGHT" every second. With only one tape line, a player who sways calls a flood of changes. Now use the rule: "RIGHT only past the far tape, MIDDLE only before the near tape". What happens to the flicker?
2. **Fire once.** A *referee* holds a ruler level just above the player's head. The detector shouts "JUMP!" when the player's head goes above it. Play two ways: (a) shout every second while the head is above the line; (b) shout once, and don't shout again until the head comes down. Which is a better game control?
3. **Time window.** The player jumps and lands with bent knees. Did the detector want to shout "DUCK"? Agree on a rule to ignore it.

## 2. Design it in your own words

1. Write the lane rule using `dx`, `laneT` and a small gap. In which range of dx do you stay in your current lane?
2. Write the jump rule in words. What makes it fire? What re-arms it? Why can't it just be "if rise > jumpT, jump"?
3. Why should the duck be *held* when the jump is *fire once*? Which mistakes from real bodies must you ignore, and for how long?
4. How will a player start a run without touching the keyboard? What should happen if they walk out of the picture mid-run?
5. The keyboard already calls runner actions. Which actions in `runner.js` should the body use, so both work the same way?

**Turning it into a prompt.** This is the biggest step, so split it up. Build the lanes first and test them. Then the jump, then the duck, then the extras. Give the agent *your* rules from the questions above, with numbers to start from.

Prompt hints. A good prompt for this step mentions:

- a new file in `src/vision/` for gestures, using the baseline from step 10 and the `settings` thresholds
- lanes as **absolute zones** with **hysteresis** (say how big the gap is)
- jump: **edge-triggered**, with an "armed" flag and a lower re-arm level
- duck: **held** while you stay down, with a lower release level
- the two **time windows** (after a jump, after a duck)
- slowly following **posture drift** only while standing normally
- calling the *existing* runner actions, the same ones the keyboard uses
- **hands up** to start, **pause** when the player leaves the picture
- **sliders** for the three thresholds, saved in the browser
- on-screen "chips" that light up LEFT / MID / RIGHT / JUMP / DUCK, for testing

## 3. Build it with your coding agent

These are the files that change in the checkpoint compared with step 10:

| File | New or changed | What it does |
|---|---|---|
| `src/vision/gestures.js` | New | `readGestures` turns dx and rise into lane, jump and duck (with hysteresis, re-arming, time windows and drift). `handsRaised` checks both wrists are above the nose. |
| `src/ui/settings.js` | New | `buildSettingsPanel` makes the "Motion sensitivity" sliders for `laneT`, `jumpT` and `duckT`, saved in the browser, plus a Recalibrate button. |
| `src/vision/vision.js` | Changed | After calibration, calls `readGestures` for each player every frame. New `checkHandsUp` starts the run after both hands are up for 0.9 s. Calls `updateChips`. Shows the new `ready` card. Loads the model with `PLAYER_COUNT`. |
| `src/game/game.js` | Changed | Starts the runner in the lane you're standing in. `update` pauses to `'lost'` when you leave the picture and counts down again when you're back. Also adds two-player results (`records.wins`, `showDuoResult`, `resetWins`) for step 12. |
| `src/ui/hud.js` | Changed | New `updateChips` lights up the chips. The text under the preview now says `tracking`, `calibrating` or `no person detected`. |
| `src/ui/screens.js` | Changed | `ready` card with a hands-up progress bar, a `lost` card ("Where did you go?") and a game-over card with hands-up and Recalibrate. Also two-player versions for step 12. |
| `src/ui/input.js` | Changed | Recalibrate only works in camera mode. Adds key sets for two players and a `resetWins` button for step 12. |
| `src/main.js` | Changed | Calls `buildSettingsPanel()`. Adds comments to the game loop. Adds `settings` and `readGestures` to `window.__bodyRush`. |
| `index.html` | Changed | Adds the chips (`#chips0`: LEFT, MID, RIGHT, JUMP, DUCK) and an empty `<details id="settings">` for the sliders. |

> **Heads-up:** the checkpoint is the finished game, so it also contains two-player code (`PLAYER_COUNT === 2`, `DUO`, `records.wins`). That's step 12. For now, only build the one-player version.

**What you should see.** In your project folder, run `python3 -m http.server 8765` and open http://localhost:8765/ in Chrome. Click **Start with camera**, allow the camera and calibrate.

- The **"You're calibrated ✓"** card says "Raise both hands above your head to start" and shows a bar.
- Before you start, step sideways, hop and squat. The runner copies you, and the chips under the preview light up.
- Hold both hands up: the bar fills, then 3, 2, 1, GO!
- Step into the left or right zone to change lane. Hop to jump hurdles. Squat to roll under gates.
- Walk out of the picture: "Where did you go?". Walk back: a new countdown.
- Open **Motion sensitivity** under the preview: moving a slider moves the lines on the preview.
- On game over, raise your hands to run again. The keyboard still works the whole time.

> **Stuck?**
> - Compare with the checkpoint: `diff -r my-body-rush/src learn/steps/11-body-controls/src`.
> - Jumps or ducks not working? Watch the chips and the lines on the preview. Is your dot crossing the line? Try the sliders or recalibrate with `C`.
> - Still stuck? Back up your folder, copy `learn/steps/11-body-controls/` as your project, and carry on from there.

## 4. Read and explain

1. Open `src/vision/gestures.js` and find the lanes part of `readGestures`. With `laneT` = 0.55 and `h = 0.1`, at what `dx` do you move to the right lane? At what `dx` do you come back to the middle? You're in the right lane and `dx` is 0.5: which lane are you in, and why?
2. Find the jump part. Why does it need `jumpArmed`? What would happen without it if you stayed on tiptoe? At what value of `rise` does it re-arm (with `jumpT` = 0.2)?
3. Find `p.ignoreDuckUntil = now + 650` and `p.ignoreJumpUntil = now + 300`. Explain what real body movement each one protects against.
4. The duck sets `r.poseDuck`. Open `src/game/runner.js` and find `isDucking`. Explain why the duck is "held" but the jump is "fire once".
5. Find the "Slowly follow small posture changes" block. When does it run, and why only then? Why are `0.01` and `0.004` such small numbers?
6. Open `src/ui/input.js` and `src/vision/gestures.js`. Which runner functions does the keyboard call, and which does the body call? `moveLane` and `setLane` both change lane: what's the difference, and why does each input use the one it does?

## 5. Tinker

Predict first, write it down, then test. Change it back afterwards.

1. **No hysteresis.** In `readGestures`, change `h = 0.1` to `h = 0`. Stand right on a dashed lane line and sway a tiny bit. Watch the chips.
2. **Forget the landing.** Change `p.ignoreDuckUntil = now + 650` to `p.ignoreDuckUntil = now + 0`. Do some big jumps and land with bent knees.
3. **Re-arm too early.** In the jump part, change `settings.jumpT * 0.45` to `settings.jumpT * 0.95`. Do one big hop and watch how many times JUMP lights up.
4. **Playtest the sliders.** Open **Motion sensitivity**. Set "Jump height needed" to its lowest (`0.08`), then its highest (`0.6`), and play a round with each. Find the value that feels best for you, and write down why. Ask a friend of a different height to try your setting.

## 6. Checkpoint ✓

- [ ] Raising both hands for about a second starts the run.
- [ ] Stepping sideways changes lane, and standing on a lane line doesn't make the runner flicker.
- [ ] One hop gives exactly one jump.
- [ ] Squatting rolls for as long as I stay down. Landing from a jump doesn't roll, and standing up doesn't jump.
- [ ] Walking out of view pauses the game, and coming back starts a countdown.
- [ ] The sliders move the lines on the preview, and they're remembered after a reload.
- [ ] The keyboard still works.
- [ ] I've playtested with at least one other person and changed one setting for a reason.

## Words to know

- **Gesture:** a body movement the game turns into an action.
- **Threshold:** the line you have to cross for a gesture to count.
- **Hysteresis:** using two slightly different lines for "switch on" and "switch off", so a value near the line doesn't flicker.
- **Edge-triggered:** reacting once when a line is *crossed*, not all the time you're past it.
- **Re-arm:** getting a fire-once trigger ready to fire again.
- **Held action:** an action that lasts as long as you keep doing the movement.
- **Drift:** slow, small changes in how you stand over time.
- **Playtesting:** watching real people play so you can find and fix what feels wrong.

<details>
<summary>Answer key (for teachers)</summary>

**Section 4**

1. Right lane when `dx > 0.65` (`T + h`). Back to the middle when `|dx| < 0.45` (`T - h`). At `dx` = 0.5 you stay in the right lane: none of the three `if`s match, so `lane` keeps its old value. That gap is the hysteresis.
2. The pose is read about 30 times a second. Without `jumpArmed`, every frame above the line would call `jump`, so you'd keep bouncing as long as you stayed up. It re-arms when `rise < 0.2 × 0.45 = 0.09`, i.e. when you're nearly back to normal.
3. 650 ms: when you land, your knees bend and your shoulders dip below normal, which could cross the duck line. 300 ms: when you stand up from a squat, your shoulders rise fast and might overshoot the jump line.
4. `isDucking` is true while `r.rollT > 0` *or* `r.poseDuck`. So the runner stays low exactly as long as you stay low (at least 0.35 s, from `startDuck`). A jump is a single launch (`jumpBuffer`, then gravity takes over), so it only makes sense to fire it once.
5. Only when you're not ducking, the jump is armed, and you're close to the baseline (`Math.abs(p.rise) < settings.jumpT * 0.35`). Otherwise a real jump or duck would drag the baseline with it. The numbers are tiny so the baseline follows slow slouching over many seconds, but not quick movements.
6. Keyboard: `moveLane`, `jump`, `roll`. Body: `setLane`, `jump`, `startDuck`. All are in `runner.js`. A key press means "one lane left/right" (relative), so it uses `moveLane(r, ±1)`. Your body position *is* a lane (absolute), so it uses `setLane(r, lane)`. `roll` has a fixed length because a key press is short. `startDuck` works with `poseDuck`, so the roll lasts as long as you stay down.

**Section 5**

1. The chips (and the runner) flicker between MID and the side lane when you stand on the line.
2. After big jumps, the DUCK chip sometimes flashes and the runner rolls on landing.
3. JUMP may light up twice for one hop, because a small wobble near the top re-arms it. If the second jump comes just before the runner lands, it's remembered (`jumpBuffer` = 0.18 s) and fires on landing, like an unwanted bounce.
4. At `0.08`, tiny movements (even nodding or breathing) trigger jumps. At `0.6`, only very big hops work, and it's tiring. Good answers name a value, and a reason that came from watching someone play.
</details>
