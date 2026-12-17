# Step 10 · Calibration

> **You'll build:** a calibration screen that learns how you normally stand, then draws your three lanes and your jump and duck lines on the camera preview.  
> **Time:** about 60–90 minutes  
> **Starts from:** `learn/steps/09-pose-detection/` (or your own step 9 project)  
> **Reference checkpoint:** `learn/steps/10-calibration/`

## 1. Learn the idea

Your control point now moves when you move. But "moved" compared with *what*?

Imagine a kitchen scale. You put an empty bowl on it and press **tare**, so it reads 0. Now it only measures the flour you add, not the bowl. **Calibration** is pressing tare on your body. The game learns your normal standing position, called your **baseline**, and then measures every movement *from* that baseline.

Why not just say "jump = shoulders above y 0.3"? Because everyone is different:

- a tall player's shoulders are higher in the picture than a short player's;
- a player near the camera looks big, and a small hop moves their shoulders a long way;
- a player far away looks small, and the same hop barely moves.

So we measure in **shoulder-widths** instead of pixels. Your shoulder width is a ruler you carry with you. When you walk away from the camera, your shoulders look narrower *and* your hops look smaller, by the same amount. "Rise by 0.2 shoulder-widths" means the same effort whether you are tall or short, near or far. This is a **relative** measurement.

How do we learn the baseline? Each reading jitters a little, so one reading isn't enough. We collect **samples** while you stand still: 36 readings, about 1.2 seconds of video. Then we check the **wobble**: did any sample stray too far from the others? If you wobbled, we keep only the newest few and keep collecting. If you were still, we take the **average** (mean) of all the samples. Averaging cancels out the little random errors, a bit like asking several people to guess the weight of a cake and averaging their answers.

The baseline stores three numbers: your x (where you stand), your y (shoulder height) and your shoulder width w. From those, we draw the lines on the preview:

```
          ┊ LEFT  ┊  MIDDLE  ┊ RIGHT  ┊
  ─ ─ ─ ─ ┊─ ─ ─ ─┊─ JUMP ─ ─┊─ ─ ─ ─ ┊   y = base.y − jumpT × base.w   (green)
  ────────┊───────┊────●─────┊────────┊   y = base.y                    (your normal height)
  ─ ─ ─ ─ ┊─ ─ ─ ─┊─ DUCK ─ ─┊─ ─ ─ ─ ┊   y = base.y + duckT × base.w   (orange)
                  ↑          ↑
       base.x − laneT × w    base.x + laneT × w
```

Remember: in the picture, a *smaller* y is *higher up*. So the jump line is base y *minus* a bit. The numbers `laneT`, `jumpT` and `duckT` are **thresholds**, all measured in shoulder-widths. In the next step, crossing them will move the runner. Today we only draw them.

### Try it without a computer

**Tare your body (10 minutes, pairs).** You need a wall, sticky notes, a piece of string and a ruler.

1. Partner A stands normally against the wall. Partner B puts a sticky note level with A's shoulders. Repeat 5 times (A steps away and back each time). The notes won't all be at exactly the same height. Average them: that is A's **baseline**.
2. Use the string to measure A's shoulder width. Cut a piece of string 0.2 shoulder-widths long (one fifth). Stick a "JUMP" note that far above the baseline.
3. Swap. Compare the tallest and the shortest person in the class. Their baselines are very different, but is a 0.2 shoulder-width hop about as hard for both?
4. Bonus: take two phone photos of the same person, near and far. Measure their shoulder width and their hop in each photo. Does the ratio stay about the same?

## 2. Design it in your own words

1. "Standing normally" must become numbers. Which three numbers will you store for the baseline, and where do they come from?
2. How will the computer know you're standing still? Describe a rule in words. What should happen if you wobble?
3. Two players hop the same amount: one is near the camera, one far away. Explain, with made-up numbers, why measuring the hop in shoulder-widths treats them fairly.
4. Where should the three lines go on the preview? (Remember that a smaller y is higher.)
5. What should the calibration screen say if nobody is in view, or the player is so far away they look tiny?

**Turning it into a prompt.** Describe the calibration *experience* first (what the player sees and does), then the rules. Ask the agent not to make the body control the game yet; that's step 11.

Prompt hints. A good prompt for this step mentions:

- a new file just for calibration, in `src/vision/`
- collecting a fixed number of samples of the smoothed shoulder point (decide how many, and how many seconds that is)
- a **wobble check** compared with the shoulder width, and what to do when it fails
- **averaging** the samples into a baseline of x, y and width
- the messages: "can't see you", "hold still", "come closer"
- a progress bar on a calibration card, then a "calibrated" card
- the **thresholds** `laneT`, `jumpT`, `duckT` in shoulder-widths (in the checkpoint they live in `settings` in `config.js`)
- drawing the lane lines and the jump/duck lines on the preview
- a way to **recalibrate** (a button and the `C` key)
- showing "sideways" and "up" in shoulder-widths under the preview, so you can test it

## 3. Build it with your coding agent

These are the files that change in the checkpoint compared with step 9:

| File | New or changed | What it does |
|---|---|---|
| `src/vision/calibration.js` | New | `resetCalibration` clears old baselines. `calibrationStep` collects `SAMPLES` readings, checks wobble and distance, and averages them. `tryFinishCalibration` locks in the baseline and warns if you're far off-centre. |
| `src/vision/vision.js` | Changed | After the model loads, it calls the new `beginCalibration`. While `game.state` is `'calibrating'`, each frame goes to `calibrationStep` and `tryFinishCalibration`. When done, the state becomes `'ready'`. The text under the preview shows "sideways" and "up" in shoulder-widths. |
| `src/ui/screens.js` | Changed | New `calibration` card (instructions and progress bar) and `calibrated` card (explains the lines). These replace the step 9 "camera ready" card. |
| `src/ui/input.js` | Changed | Adds the **Recalibrate** button action and the `C` key. |
| `index.html` | Changed | Page title only. |

> **Heads-up:** `src/ui/overlay.js` doesn't change in this step. The checkpoint's version already draws the lanes and lines as soon as a player has a `base`. If your own overlay from step 9 doesn't, your agent will need to change it too. You'll also see two-player code in `calibration.js` (`PLAYER_COUNT === 2`). That's for step 12; skip it for now.

**What you should see.** In your project folder, run `python3 -m http.server 8765` and open http://localhost:8765/ in Chrome. Click **Start with camera** and allow the camera.

- After the model loads, a **Calibrating** card appears with a progress bar.
- Stand still about 2 m back, in the middle of the picture. The bar fills in just over a second.
- If you wiggle, it says "Hold still a moment…". If you're too far away, it says "Come a little closer".
- Then **"You're calibrated ✓"** appears. On the preview, two dashed lines split the picture into three lanes (the middle one is shaded), with a green **JUMP** line, a white line at your shoulder height and an orange **DUCK** line.
- Under the preview: `sideways 0.00 · up 0.00 (shoulder-widths)`. Step right, and sideways goes positive. Hop, and up goes positive. Squat, and up goes negative.
- **Play with keyboard** starts the game. `C` (or **Recalibrate**) calibrates again.

> **Stuck?**
> - Compare with the checkpoint: `diff -r my-body-rush/src learn/steps/10-calibration/src`. Ask your agent to explain each difference.
> - Calibration never finishes? Check the console for errors, check that your whole upper body is in view, and check your lighting.
> - Still stuck? Back up your folder, copy `learn/steps/10-calibration/` as your project, and carry on from there.

## 4. Read and explain

1. Open `src/vision/calibration.js`. `SAMPLES` is `36`, and the comment says "about 1.2 seconds of video". How do 36 and 1.2 seconds fit together? (Hint: how many new pictures does a webcam give each second, and when does `detectPoses` return a result?)
2. In `calibrationStep`, find `p.calib.push({ ...p.s })` and the line with `p.calib.shift()`. After you've stood in view for 100 frames, how many samples are in `p.calib`, and which ones?
3. Find the line that calculates `wobble`. In words, what does it measure? Why is it compared with `mean.w * 0.18` and not a fixed number like `0.02`?
4. When the wobble is too big, the code does `p.calib = p.calib.slice(-10)` instead of emptying the list. What does that keep, and how does it feel for the player?
5. Open `src/vision/vision.js` and find where `sideways` is calculated. Why divide by `p.base.w`? Make up numbers for a player near the camera and one far away to show why.
6. Open `src/ui/overlay.js`. The green line is drawn at `Y(b.y - settings.jumpT * b.w)`. Why *minus*? Where is `settings.jumpT` set, and what is its value?

## 5. Tinker

Predict first, write it down, then test. Change it back afterwards.

1. **Longer calibration.** In `src/vision/calibration.js`, change `SAMPLES` from `36` to `90`.
2. **Super strict.** In `calibrationStep`, change `mean.w * 0.18` to `mean.w * 0.03`. Try to calibrate while standing as still as you can.
3. **Come closer!** Change the one-player minimum width in `if (mean.w < (PLAYER_COUNT === 2 ? 0.06 : 0.07))` from `0.07` to `0.2`. Where do you have to stand now? Could you still step sideways and stay in the picture?
4. **A higher jump line.** In `src/config.js`, change `jumpT: 0.2` to `jumpT: 0.4` inside `settings`. Recalibrate and look at the green line.

## 6. Checkpoint ✓

- [ ] After the model loads, the Calibrating card appears and its bar fills while I stand still.
- [ ] Wobbling shows "Hold still a moment…", and leaving the picture shows "Can't see you yet".
- [ ] "You're calibrated ✓" appears, and the preview shows three lanes and the green, white and orange lines.
- [ ] The sideways/up numbers are about 0 when I stand normally and change when I move.
- [ ] `C` and the Recalibrate button calibrate again.
- [ ] I can explain why we measure in shoulder-widths.

## Words to know

- **Calibration:** teaching the game what "normal" looks like for *you* before measuring anything.
- **Baseline:** your normal standing position; every movement is measured from here.
- **Sample:** one reading saved for later (here, one frame's shoulder point).
- **Average (mean):** add up the samples and divide by how many there are; it cancels out small random errors.
- **Wobble:** how far the samples spread out; a big wobble means you weren't standing still.
- **Relative measurement:** measuring something compared with something else (here, compared with your shoulder width).
- **Threshold:** a line you must cross for something to count, such as "rise 0.2 shoulder-widths to jump".

<details>
<summary>Answer key (for teachers)</summary>

**Section 4**

1. Webcams usually give about 30 pictures a second. `detectPoses` returns `null` unless there's a new video frame, so `calibrationStep` runs about 30 times a second. 36 ÷ 30 ≈ 1.2 seconds.
2. 36: always the newest 36. `push` adds to the end, and `shift` removes the oldest from the front once there are more than `SAMPLES`. It's a "sliding window".
3. For each sample, it finds how far it is from the average sideways and up/down (the up/down distance counts 1.6 times as much, so the code is stricter about bobbing up and down, which matters for the jump and duck lines). `wobble` is the biggest of those distances. It's compared with a fraction of the shoulder width so the rule is fair at any distance. Far away, all movements look smaller, so a fixed number would be too easy far away and too strict close up.
4. It keeps the newest 10 samples. The progress bar drops back to about a quarter instead of zero, so after a small wobble you only need to hold still a bit longer.
5. Dividing by the shoulder width turns "how far in the picture" into "how far in shoulder-widths". Example: near player, w = 0.3, steps 0.15 → 0.5. Far player, w = 0.1, steps 0.05 → 0.5. Same real step, same number.
6. In the picture, y grows downwards, so "higher" means a smaller y. `settings` is in `src/config.js`: `{ laneT: 0.55, jumpT: 0.2, duckT: 0.45 }`, so the green line is 0.2 shoulder-widths above your baseline.

**Section 5**

1. The bar fills about 2.5 times slower (about 3 seconds), and any wobble during that longer time sends you back.
2. Calibration takes a very long time or never finishes. Even standing still, the model's small jitter is bigger than the limit. This shows why the limit needs some slack.
3. You have to walk much closer (roughly a metre or less, depending on the camera). Then one side-step can take you out of the picture. That's why the real limit is small.
4. The green line moves twice as far above the white line. (If students have used the step 11 sliders in this browser, the saved value from `localStorage` overrides the default in `config.js`. Clear it or use a different port if the line doesn't move.)
</details>
