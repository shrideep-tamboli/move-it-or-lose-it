# Body Rush: teacher guide

Students rebuild Body Rush, a webcam-controlled endless runner, from an empty folder in **12 steps**. For each step, they learn the idea first. Then they describe what to build in their own words, build it with a coding agent (such as Claude Code), and explain the code it wrote.

- **Age:** about 12–16, little or no JavaScript needed
- **Length:** 12 sessions of 60–90 minutes
- **Needs:** a laptop with a webcam, Chrome, Python 3 (to serve files), a coding agent, and room to step left and right in front of the camera

## What's in this folder

```
learn/
├── README.md              this guide
├── student-CLAUDE.md      tutor rules for the student's coding agent (copy into their project)
└── steps/
    ├── 01-hello-3d/       each folder = a runnable snapshot of the game at the end of that step
    │   ├── LESSON.md      the lesson: concept, activity, design questions, explain-back, tinkering, checklist
    │   ├── index.html
    │   └── src/ …
    ├── 02-endless-world/
    └── … up to 12-two-players/
```

Each step folder is the **answer key** and the **rescue point**. A student who falls behind copies the previous step's folder and carries on from there.

## Course map

| Step | Students build | Big idea | New files |
|---|---|---|---|
| 01 Hello 3D | A spinning cube in a 3D scene | Scene, camera, light; the **game loop** and frame time (`dt`) | `index.html`, `main.js`, `config.js`, `world/scene.js` |
| 02 Endless world | Track and buildings rushing past | **The world moves, not the player**; recycling objects | `world/textures.js`, `world/environment.js`, `utils.js` |
| 03 Runner and lanes | A character that switches lanes with the arrow keys | Game state vs. what's drawn; smooth movement | `game/runner.js`, `game/state.js`, `world/runnerModel.js`, `world/view.js`, `ui/input.js` |
| 04 Jump and roll | Jumping and rolling | Velocity and gravity | (changes `runner.js`, `input.js`) |
| 05 Obstacles | Trains, hurdles, gates and coins (you're a ghost) | Procedural generation; **fairness rules** | `game/course.js`, `world/meshes.js` |
| 06 Crashes and coins | Crashing, coin pickup, score, sounds | **Bounding-box collisions** | `game/collisions.js`, `game/game.js`, `audio.js`, `ui/hud.js`, `ui/dom.js` |
| 07 Game flow | Menu, countdown, pause, game over, best score | **State machines** | `ui/screens.js` |
| 08 Webcam | Live mirrored camera preview | Images are pixels; permissions and privacy | `vision/webcam.js`, `vision/vision.js` |
| 09 Pose detection | Skeleton drawn over the video | **How an AI pose model works**; smoothing noisy data | `vision/poseModel.js`, `vision/tracking.js`, `ui/overlay.js` |
| 10 Calibration | Learns your normal stance and draws your lanes and jump/duck lines | Baselines; measuring in shoulder-widths | `vision/calibration.js` |
| 11 Body controls | The full game, played with your body | Thresholds, hysteresis, triggers that fire once; playtesting | `vision/gestures.js`, `ui/settings.js` |
| 12 Two players | Split-screen race; the first to crash loses | Telling people apart; split-screen rendering | `duo.html` |

Steps 1–7 make a complete keyboard game. Steps 8–11 swap the keyboard for the body. Step 12 is the bonus.

## How every lesson runs

Every `LESSON.md` follows the same six parts. Each part keeps the learning ahead of the coding agent.

1. **Learn the idea** (15–20 min). Read and discuss the concept, then do the activity away from the computer.
2. **Design it in your own words.** Students write answers to the design questions *before* touching the agent. Their answers become their prompt. The lesson gives prompt *hints*, never a finished prompt.
3. **Build it with your coding agent.** The agent builds only this step. The table of files shows what should appear.
4. **Read and explain.** Students answer explain-back questions that point at real functions and lines. **Don't move on until they can.** This is where the learning is checked.
5. **Tinker.** Change one number, predict what happens, then test it.
6. **Checkpoint ✓.** Tick the checklist. If something is missing, compare with the reference step folder.

Answer keys sit at the bottom of each lesson in a collapsed "Answer key (for teachers)" section.

## Setting up a student's project

1. Make an empty folder for the student, e.g. `my-body-rush/`.
2. Copy `learn/student-CLAUDE.md` into it **as `CLAUDE.md`**. Claude Code reads this file automatically. It makes the agent:
   - build only the current step
   - ask the student to explain the idea first
   - comment its code and explain it
   - leave a small `TODO(student)` for the student to write themselves
3. Optional: in Claude Code, switch the output style to **Learning**. The agent then asks the student to write some pieces of code.
4. Give students the `LESSON.md` for the current step. Keep the step folders available for comparison or rescue, but discourage copying them by default.

## Running any step (or the student's project)

From the folder that contains `index.html`:

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765 in **Chrome**.

To view the reference steps, run the same command in the `body-rush/` folder and open http://localhost:8765/learn/steps/01-hello-3d/ (change the folder name for other steps).

Why a server? Browsers only allow the camera, and loading code from several files, on `http://localhost` or `https://`. Double-clicking `index.html` won't work from step 8 onwards.

## Practical tips

- **Camera permission on a Mac:** if Chrome can't see the camera, enable it in System Settings → Privacy & Security → Camera → Chrome.
- **Space and light:** players need about 2 m from the laptop (2.5 m for two players), room to step sideways, and light in front of them rather than behind.
- **Sensitivity:** if jumps or ducks don't register, or trigger by accident, use the "Motion sensitivity" sliders (from step 11), or recalibrate with `C`.
- **Privacy:** the pose model runs inside the browser. The video is never uploaded, and nothing is saved except the best score in the browser's own storage. Say this to students in step 8; it's a good conversation about responsible AI.
- **Internet:** Three.js and the pose model download from public CDNs, about 6 MB for the model on first use, and are cached after that.

## Assessment ideas

- The explain-back answers (section 4) are written evidence of understanding, one set per step.
- After step 7: "Draw the game's state machine from memory."
- After step 11: playtest someone else's game and write one change to the thresholds with a reason.
- Final mini-project: add one new thing, such as a new obstacle, a "lean" gesture, or a power-up. Students write the design first, then build and explain it.

## For maintainers

The finished game lives in `body-rush/src/`. Steps 11 and 12 are copies of it, and earlier steps are trimmed versions. If you change the finished game, update `steps/11-body-controls/` and `steps/12-two-players/` to match. The original single-file versions of the game are in `body-rush/legacy/`.
