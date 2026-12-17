# Step 12 · Two players

> **You'll build:** a split-screen race for two players and one camera, where the first one to crash loses.  
> **Time:** about 60–90 minutes  
> **Starts from:** `learn/steps/11-body-controls/` (or your own step 11 project)  
> **Reference checkpoint:** `learn/steps/12-two-players/`

## 1. Learn the idea

Two players, one camera. That brings four new problems.

**1. Find two people.** We tell the pose model to look for up to two people (`numPoses`). It returns a list of people, but in no particular order. The first person in the list might be either player, and it can change from one frame to the next.

**2. Decide who is who.** Our rule: sort the people from left to right. Whoever is on the left of the (mirrored) picture is **P1**, and whoever is on the right is **P2**. That's why players mustn't swap places mid-race.

Sometimes the model only finds one person, because the other is hidden or half out of frame. Then we ask: whose *last known position* is this person nearest to? Imagine a teacher who looks away for a second. When she looks back, the child by the window is probably still the same child.

And sometimes the model finds the *same* person twice, almost on top of each other. So there's a **guard**: two detections closer than 0.6 shoulder-widths count as one person.

**3. Calibrate each player.** Each player gets their own baseline, their own lanes and their own jump and duck lines. They also need room: if P1 steps right and P2 steps left at the same time, they mustn't bump into each other. So calibration checks they're standing far enough apart.

**4. Make it fair, and show it.** Both players run on **one shared course**: the same obstacles at the same distances. The 3D world has two copies of the track, far apart (at x = −70 and x = +70), and every obstacle is drawn once on each. The players face exactly the same challenge.

To show both, we use **split screen**. We draw the 3D scene twice per frame, from two cameras. Each drawing goes into its own rectangle of the screen, called a **viewport**. A **scissor** cuts off anything outside that rectangle, like masking tape when you paint a straight edge.

```
  camera picture (mirrored)                 game screen
┌──────────────────────────────┐   ┌──────────────┬──────────────┐
│    ● P1             ● P2     │   │   P1 track   │   P2 track   │
│   (left)           (right)   │   │  viewport 0  │  viewport 1  │
└──────────────────────────────┘   └──────────────┴──────────────┘
```

**Ending the race.** The first player to crash loses, and the other wins. If both crash in the *same frame*, it's a **draw**. A win counter is saved in the browser, so you can play "best of five".

One more neat idea: the 1-player and 2-player games run the **same code**. The page says `<body data-players="2">`, and `src/config.js` reads that and sets `PLAYER_COUNT`. Everything else asks `PLAYER_COUNT` what to do.

### Try it without a computer

**Who's who? (10 minutes, groups of four).** One person is the **tracker**, two are **players** and one is the **referee**.

1. The tracker closes their eyes. The players stand somewhere at the front. The tracker opens their eyes for one second and says who is P1 (left) and P2 (right). Easy!
2. Eyes closed again. One player crouches behind a desk, and the other moves a little. Eyes open: the tracker must say *which* player they can still see. How did they decide? (Nearest to where they last were.)
3. Now the players stand shoulder to shoulder and swap places while the tracker's eyes are closed. Can the tracker tell? This is why the game asks players to stand apart and not to swap.
4. **Fair course:** fold a sheet of paper in half. On each half, draw a three-lane track with the *same* three obstacles at the *same* distances. Why would two different random courses be unfair?

## 2. Design it in your own words

1. The model gives you two people in a random order every frame. Write a rule that decides who is P1 and who is P2.
2. This frame, the model only finds one person. How do you decide which player it is? What if you don't know where anyone was before?
3. How far apart should the two players stand, and what could go wrong if they're too close?
4. Why should both players share one course instead of each getting their own random one? How will a coin work if both players can collect it?
5. When does a two-player game end? What happens if both crash at the same moment? What should be remembered between games?

**Turning it into a prompt.** Start small: get the split screen and two runners working **with the keyboard** first (P1 on A D W S, P2 on the arrow keys). Then add two-person tracking. Then the results screen.

Prompt hints. A good prompt for this step mentions:

- a second page, `duo.html`, with `<body data-players="2">`, and `config.js` reading it so **one set of code** runs both modes
- asking the pose model for **2 people** (`numPoses`)
- your P1/P2 rule: **left/right sort**, **nearest match** when only one person is visible, and a **guard** against the same person being found twice
- separate calibration for each player, and a "you're too close together" check
- **one shared course**, with a copy of each obstacle on each player's track, and coins collected separately by each player
- **split screen**: one camera per player, each drawn in its own **viewport** with a **scissor**
- first to crash loses, both at once is a **draw**, and a **win counter** saved in the browser with a reset button
- a link between the 1-player and 2-player pages

## 3. Build it with your coding agent

These are the files that change in the checkpoint compared with step 11:

| File | New or changed | What it does |
|---|---|---|
| `duo.html` | New | The 2-player page: `<body data-players="2" class="duo">`, a divider down the middle, a P1 and a P2 coin box, two sets of chips (`#chips0`, `#chips1`), a shared distance box and a big-text slot for each half. |
| `src/ui/screens.js` | Changed | The 1-player menu gets a **2-player mode** button that links to `duo.html`. |
| `index.html` | Changed | Page title only. |

**Why so few?** The checkpoint's `src/` is the finished game, and the *same* code runs both pages. So the two-player parts were already in the reference code before this step. If your own game is one-player only, these are the places your agent needs to change. Do them one at a time, testing as you go:

| Where the 2-player code lives | What it does |
|---|---|
| `src/config.js` | `PLAYER_COUNT` from `data-players`. Two tracks (`TRACK_OFFSETS` = `[-70, 70]`), a wider webcam picture (`WEBCAM_SIZE` 960 × 540), two outfits (`MODEL_COLORS`) and the camera settings (`CAMERA_VIEW`). |
| `src/vision/poseModel.js`, `src/vision/vision.js` | `loadPoseModel(PLAYER_COUNT)` sets `numPoses`. `processVision` loops over every player. |
| `src/vision/tracking.js` | `assignPeople`: left/right sort, duplicate guard, nearest match. |
| `src/vision/calibration.js` | Each player calibrates separately ("waiting for the other player"). `tryFinishCalibration` checks the players are far enough apart. |
| `src/game/course.js` | One course. `o.meshes` holds one copy of each obstacle per track, and `c.taken` records each player's coins separately. |
| `src/world/scene.js` | One camera per track. `render` draws each one into its own viewport with a scissor. |
| `src/game/game.js` | `crash`, `gameOver`, the draw, `records.wins` and `resetWins`. |
| `src/ui/screens.js`, `src/ui/input.js`, `src/ui/hud.js`, `src/ui/overlay.js`, `styles.css` | Duo cards, P1/P2 keys, chips for each player, coloured skeletons with names, and `body.duo` styles. |

**What you should see.** In your project folder, run `python3 -m http.server 8765` and open http://localhost:8765/ in Chrome. Click **2-player mode** (or open http://localhost:8765/duo.html directly).

- **Play with keyboard:** the screen is split down the middle. P1 (blue) uses A D W S, and P2 (pink) uses the arrow keys. Both halves show the same obstacles at the same distances.
- **Start with camera** (allow the camera): stand side by side about 2.5 m back. The card shows a bar for each player. The first one to hold still sees "Ready ✓ — waiting for the other player".
- If you're too close together, a red message asks you to move apart.
- On the preview, each skeleton is in its player's colour with a P1/P2 label. The text underneath says `2 of 2 players detected`.
- Both players raise both hands to start. When one crashes, their half shows **CRASH** and the other half shows **WIN!**
- The result card shows the winner (or "It's a draw! 🤝"), each player's coins and **MATCH WINS**. **Reset wins** sets them back to 0.
- If one player walks out of view, the game pauses with "Where did P2 go?" (or P1).

> **Stuck?**
> - Get it working with the keyboard before you add the camera.
> - Compare with the checkpoint: `diff -r my-body-rush learn/steps/12-two-players`. Look especially at the files in the second table above.
> - Still stuck? Back up your folder, copy `learn/steps/12-two-players/` as your project, and carry on from there.

## 4. Read and explain

1. Open `src/config.js` and find `PLAYER_COUNT`. How does it know which page you opened? Name three other constants that change in two-player mode, and explain why `WEBCAM_SIZE` is wider. Then follow `loadPoseModel(PLAYER_COUNT)` from `src/vision/vision.js` into `src/vision/poseModel.js`: which option does the number end up in?
2. Open `src/vision/tracking.js` and find `assignPeople`. When two people are found, `dets.sort((a, b) => a.raw.x - b.raw.x)` sorts them. Why does "smallest x" mean P1? Then explain the `if` with `0.6 * Math.max(left.raw.w, right.raw.w)`. What problem does it guard against?
3. Still in `assignPeople`, look at the part for `candidates.length === 1`. What does `ref(p)` return? How is the player chosen when both players have a position? And when they don't, what is `camInfo.aspect / 2`?
4. Open `src/vision/calibration.js` and find `tryFinishCalibration`. Work out `need` when `settings.laneT` is 0.55. What does each part of `2 * (settings.laneT + 0.1) + 1.6` stand for? The warning converts shoulder-widths to metres with `* 0.4`. What is that assuming?
5. Open `src/game/course.js` and find `addObstacle` and `addCoin`. Why is `meshes` a list, and why is `taken` a list? Then open `src/game/game.js`: in `update`, `const crashed = runners.filter(hitsObstacle)`. How does that make a draw possible? How does `gameOver` decide whether to add a win?
6. Open `src/world/scene.js` and find `render`. What are `slice`, `setViewport` and `setScissor` doing for each camera? Why does the last camera get `w - x` instead of `slice`? What happens in one-player mode, when there's only one camera?

## 5. Tinker

Predict first, write it down, then test. Change it back afterwards.

1. **A jumpy guard.** In `src/vision/tracking.js` → `assignPeople`, change `0.6 * Math.max(left.raw.w, right.raw.w)` to `3 * Math.max(left.raw.w, right.raw.w)`. Stand at a normal distance apart and watch the text under the preview.
2. **No elbow room.** In `src/vision/calibration.js` → `tryFinishCalibration`, change `+ 1.6` to `+ 0`. Calibrate standing close together, then both step towards each other.
3. **Neighbouring tracks.** In `src/config.js`, change `TRACK_OFFSETS` for two players from `[-70, 70]` to `[-6, 6]`. Play with the keyboard. (One player isn't affected: it stays `[0]`.)
4. **Slow to notice.** In `src/game/game.js` → `update`, change `now - p.lastSeen > 700` to `now - p.lastSeen > 3000`. During a race, one player steps out of view.

## 6. Checkpoint ✓

- [ ] The 1-player menu has a **2-player mode** button, and the duo menu links back.
- [ ] `duo.html` shows a split screen. P1 is on the left with A D W S, and P2 on the right with the arrow keys.
- [ ] Both halves show the same obstacles at the same distances, and coins are collected separately.
- [ ] With the camera, both players calibrate, standing too close gives a warning, and the left player is P1.
- [ ] Each runner copies its own player, and raising hands starts the race.
- [ ] The first crash ends the race with CRASH / WIN!, and a crash by both at once is a draw.
- [ ] The match-wins counter goes up, survives a reload and can be reset.
- [ ] I can explain how the game decides who is P1 and who is P2.

## Words to know

- **numPoses:** the setting that tells the pose model how many people to look for.
- **Assignment:** deciding which detected person belongs to which player.
- **Nearest match:** giving a detection to whichever player was last seen closest to it.
- **Split screen:** drawing the game more than once, side by side, one view per player.
- **Viewport:** the rectangle of the screen that one drawing goes into.
- **Scissor:** a rule that stops drawing outside a rectangle, so one view can't paint over another.
- **Draw:** a result where nobody wins, here because both crashed in the same frame.

## Where next?

You've built the whole game. Some ideas for your own extension (design it in writing first, then build it, then explain it):

- **A new obstacle**: for example a low bar you must duck under *and* jump over in a row, or a moving barrier. Add it to `HEIGHTS` and `makeRow` in `course.js`, and keep it fair.
- **A new gesture**: a **lean** (one shoulder lower than the other) to grab coins on the side, or **arms out** for a speed boost. Use the landmarks you already have.
- **Power-ups**: a magnet that pulls in coins, or a shield that saves you from one crash.
- **Your own sounds or look**: change the colours, textures or sound effects.
- **A class leaderboard**: everyone's best scores in one list. The game only saves scores in your own browser, so a shared leaderboard would need a **backend** (a server that stores the scores). Think about what you'd store, and keep it to names and scores, never camera images.

<details>
<summary>Answer key (for teachers)</summary>

**Section 4**

1. `PLAYER_COUNT = document.body.dataset.players === '2' ? 2 : 1` reads the `data-players` attribute on `<body>`. Constants that change: `TRACK_OFFSETS` (`[-70, 70]` vs `[0]`), `WEBCAM_SIZE` (960 × 540 vs 640 × 480), `MODEL_COLORS` (two outfits), `CAMERA_VIEW` (different lens settings). A wide picture has more room for two people side by side. The number becomes the `numPoses` option of the Pose Landmarker.
2. `raw.x` is mirrored and measured from the left of the screen, so the smallest x is the person on the left, who is P1. If the right person is more than 0.6 shoulder-widths to the right of the left one, they are two people. If not, they're almost in the same spot, which probably means the model found the *same* person twice. Then only one (`left`) is kept, and it goes through the one-person rule.
3. `ref(p)` is the player's smoothed position `p.s.x`, or their baseline `p.base.x` if there's no smoothed position, or `null`. If both players have one, the detection goes to the nearer player. If not, `camInfo.aspect / 2` is the middle of the picture (in image heights): left half → P1, right half → P2. The other player gets nothing, so they're marked not present.
4. `need = 2 × (0.55 + 0.1) + 1.6 = 2.9` shoulder-widths between the two players' centres. `laneT + 0.1` is how far each player must step to switch lanes (threshold plus hysteresis). Both might step towards each other, hence × 2. The 1.6 is space left over for two bodies. `* 0.4` assumes a shoulder width is about 0.4 m, to turn the shortfall into metres.
5. One obstacle in the game rules gets one 3D copy per track (`TRACK_OFFSETS.map(...)`). `taken` has one true/false per player, so P1 grabbing a coin doesn't remove it from P2's track. `runners.filter(hitsObstacle)` collects *every* runner that crashed this frame. If it's both, `game.losers` has 2 entries, `winner` is −1 (a draw), and no win is added. Otherwise the other player's win count goes up and is saved with `store.set('bodyrush.duoWins', ...)`.
6. `slice` is the screen width divided by the number of cameras. For each camera, `setViewport` says where on the canvas to draw, and `setScissor` stops any drawing (including clearing the background) outside that rectangle, so the second view can't wipe the first. The last camera takes `w - x` so leftover pixels from rounding down aren't left blank. With one camera, `slice` is the whole width, so it's a normal full-screen picture: the same code works for both modes.

**Section 5**

1. Two players standing normally are often less than 3 shoulder-widths apart, so they're treated as one person. The right-hand player keeps disappearing ("1 of 2 players detected"), and the race may pause with "Where did P2 go?".
2. Calibration accepts players standing close together. When they both step inwards they bump into each other, and if they get within 0.6 shoulder-widths the tracking merges them or swaps P1 and P2.
3. The tracks are only 12 units apart, but each track is 9 wide with buildings beside it. Buildings stick through the neighbouring track, and each player can see the other runner next to them.
4. The game takes 3 seconds to notice. Meanwhile that player's runner keeps running with nobody controlling it, and often crashes before the "Where did…?" pause appears.
</details>
