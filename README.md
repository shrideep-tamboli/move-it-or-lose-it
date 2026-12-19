# Move It or Lose It

*(formerly Body Rush)*


An endless rail runner you control with your body through the webcam: step sideways to switch lanes, hop to jump, squat to roll.
`index.html` is the 1-player game, `duo.html` is a 2-player split-screen race (first to crash loses).

Everything runs in the browser. There is no backend: the pose model runs on your own computer and no video is uploaded.

**Teaching this?** The `learn/` folder has a 12-step course in which students rebuild the game from scratch with a coding agent, learning each part first. Start with [learn/README.md](learn/README.md).

## What's new

- **Names and online leaderboard**: type your name on the menu before playing (two names in 2-player mode). Solo scores go to an online leaderboard with separate boards for body (camera) and keyboard play, each for endless runs and the daily challenge. During camera runs keyboard steering is switched off (P, Esc and C still work), so the body boards are body-only. 2-player races are rated too: each player has an Elo-style rating (everyone starts at 1000; beating a higher-rated player earns more), shown with wins–losses on separate Body and Keyboard boards. Races under 50 m don't count, the two players need different names, and the same pair can change their ratings at most 10 times a day. Names are filtered for rude words and scores are sanity-checked on the server (`api/leaderboard.mjs`). The leaderboard needs a Redis database connected to the Vercel project (see *Online leaderboard setup* below); without it the game just says the leaderboard is offline.
- **Daily challenge**: pick *Daily challenge* on the menu for today's course (by UTC date). Everyone gets exactly the same obstacles, coins and power-ups, and difficulty rises with distance on a fixed curve instead of adapting to you. It has its own daily leaderboard.
- **Dodge combo**: every obstacle you dodge (jump, duck, side-step or run over it on the roofs) builds a streak; every 5 in a row adds ×1 to your distance score, up to ×5. A hit taken by a hoverboard ends the streak.
- **Workout stats**: the results show jumps, squats/rolls and side-steps, plus a rough calorie estimate in camera mode.
- **Badges**: 12 achievements (1 km club, coin magnet, untouchable, rooftop runner, on the board…) saved per player name in this browser; see them under *Badges* on the menu.
- **Race a bot** (`duo.html`): one person plays against a computer-controlled P2, with the camera or the keyboard, at Easy, Normal or Hard (`game/bot.js`). The bot plays by the same rules (lanes, jump, roll, hoverboard) and sometimes misjudges a jump, forgets to roll or freezes at a train, more often the further the race goes, so you can beat it.
- **Coin sound**: a bright two-note "ching" whose pitch climbs while you collect coins in a row.
- **Squat line lower**: the default is 0.65 (was 0.45), and a squat only counts once it has been held for about 0.14 s and you are not already coming back up, so bending your knees to load a jump is not read as a duck. You can still move the line with the slider.
- **Running animation**: the two legs are levelled so both feet land (before, one foot stayed on the ground while the other hovered), each foot is on the ground for under half of its cycle with a short flight phase, the heel kicks up in the swing, the arms bend about 90°, and the cadence rises from about 4 to 5 steps a second with speed.
- **Faster body tracking**: the camera asks for 60 fps, and quick, deliberate moves (side-steps, hops, squats) trigger while you are still moving rather than after you finish. Voice commands have been removed; race commentary stays. The camera preview shows camera fps, pose-model time and game fps.
- **Full-body running**: each runner gets a skeleton fitted to its model at load time (hips, knees, ankles, spine, shoulders, elbows). Legs stride with knee drive and flat-footed landings, bent arms pump opposite the legs, and the shoulders twist against the hips.
- **Hoverboards on demand**: you carry one hoverboard at the start of each run and earn another every 500 m (up to three). Raise one hand above your head for half a second (or press E; P2 presses Shift) to ride one. It takes one hit for you. Board pickups still work as before.
- **Pause gesture**: in camera mode, stretch both arms out to the sides (a T, roughly at shoulder height) and hold until the on-screen bar fills (under a second). Lower your arms and do it again to resume. (This replaces crossed arms, which the pose model often lost because the wrists hide in front of the chest.)
- **Locks on to the player**: the camera now looks for a few extra people and ignores them. Calibration locks on to the person nearest the camera (the two nearest in 2-player mode); after that only someone of the same size near the player's spot is followed, so people in the background or walking past are ignored (shown as grey skeletons). The player's clothing colours are remembered too (`vision/appearance.js`), so someone walking right past in front of or behind them can't take over. **Click a person in the camera preview to lock on to them**; they then recalibrate. With 2 players, click P1 first, then P2 (the preview says who the next click picks, and each locked person is labelled). During 2-player calibration the preview moves to the front and grows, with the instructions below it.
- **Coin sound**: a bright two-note chime that climbs in pitch during a coin streak; in 2-player mode each player's coins play from their own side.
- **Character sounds** (`src/voices.js`, clips in `assets/voices/`): recorded effort grunts when a runner jumps, does a super jump, rolls or ducks, and drops off a train roof (with a thud), plus an air whoosh from the side you move to when switching lanes. Kai, Dex and Zip share a male voice at different pitches, Mia has her own. In 2-player mode sounds come from each player's side. Clips are by VoiceBosch/SoundBiter and Simone Bruhn (CC BY-SA 4.0); see `assets/voices/README.md` for credits.

- **Race commentary** uses B or the Commentary button. Select Hear voice to preview audio. Captions accompany speech. Bundled voice clips play through the game audio engine when generated speech is unavailable. Music softens during calls. When served on localhost or 127.0.0.1, the game asks local Ollama for short variations on event lines using llama3.2:3b. It sends sample lines only. Built-in calls cover startup and unavailable models. Music has its own switch.

- **Live difficulty director** adjusts speed during play based on clean passes and crashes. It estimates response timing and uses it to space upcoming rows.
- **Route planning** checks for reachable clear lanes when placing rows. Optional coins and power-ups favor the planned route, and easier runs can receive extra shields or jump boosts.
- **Personal coach** gives a tip for the hazard involved in a crash on the solo results screen.
- **Original music** is synthesized locally during play and changes intensity with difficulty. Use Music On/Off on the menu to toggle it.
- **Hand-built obstacles** include procedural trains, hurdles and gates with detailed panels, lights, wheels and roof vents.

- **Four 3D runners**: Kai, Mia, Dex and Zip (pick one on the menu; in 2-player mode each player picks). Their faces are painted in an Arcane-style painterly look: hand-painted warm/cool skin tones, brushstroke texture, soft stepped light ramp, rim lights and painted eyes.
- **Ramps onto train roofs**: run up a ramp, race along the roofs, hop between roofs, drop off the end.
- **Moving trains** roll towards you with headlights and a horn. A lane is kept clear ahead of each one so there is always a way out.
- **Custom obstacle models**: commuter trains with glazed windows, enamel panels, wheel bogies, marker lights and couplers; reflective metal hurdles; and a lit crossing gate. Coins, power-ups and scenery props still use `assets/kit.glb`.
- **Camera pause gesture**: hold a T (both arms out to the sides) until the bar fills to pause; lower your arms and repeat to resume. Keyboard pause remains available with `P` or `Escape`.
- **Power-ups**: magnet, super-jump sneakers (high enough to jump onto roofs), jetpack (with a coin trail in the sky), hoverboard shield (takes one hit), double score.
- **New look**: golden-hour lighting with real-time shadows, image-based lighting, normal-mapped surfaces with grime and wear, anisotropic steel rails, clearcoat paint, and a post-processing camera: bloom, god rays, lens flare, depth of field, chromatic aberration, speed blur, filmic tone mapping, colour grade, vignette and film grain. Pick **Low / High / Ultra** graphics on the menu (Ultra adds ambient occlusion and depth of field while racing; Low turns post-processing off for slower computers).

Models: `assets/characters.glb` and `assets/kit.glb` were made from the two Tripo models, decimated and compressed for the browser (about 5 MB together).

## Run it

**Mac** — Extract the ZIP and double-click `Start Move It or Lose It.command`. The launcher uses Python 3 and opens your default browser. Keep Terminal open while playing. Press Control+C in Terminal to stop. If the launcher is unavailable, open Terminal in the extracted folder and run `python3 serve.py`. Allow camera access when the browser asks.


Browsers only allow the camera on `http://localhost` (or https), and the 3D models can't load from a double-clicked file, so serve the folder:

```bash
python3 serve.py
```

(`serve.py` is the same as `python3 -m http.server 8765 --bind 127.0.0.1`, but tells the browser not to cache the game's files, so after an update you never get a broken mix of old and new files. If a page ever loads blank after updating, press Cmd/Ctrl+Shift+R.)

or double-click `Start Move It or Lose It.bat` on Windows. The first load needs internet (Three.js and the font come from a CDN).

Then open http://localhost:8765 in Chrome (or http://localhost:8765/duo.html for two players).

## Online leaderboard setup

The leaderboard is one Vercel Function, `api/leaderboard.mjs`, storing scores in Upstash Redis:

1. In the Vercel dashboard open this project → **Storage** → **Create Database** → **Upstash for Redis** (Marketplace, free plan) and connect it to the project. This adds `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL`/`KV_REST_API_TOKEN`).
2. Redeploy. `GET /api/leaderboard?board=endless-camera` should now answer with a (empty) list instead of 503.

Played from a local web server there is no `/api`, so the game shows the leaderboard as offline.

## How the code is organised

Both pages load the same code. `<body data-players="1|2">` tells `src/config.js` which mode to run.

```
body-rush/
├── index.html            1-player page (layout only)
├── duo.html              2-player page (layout only)
├── styles.css            look of menus, panels and score boxes
├── legacy/               the original single-file versions, kept for reference
└── src/
    ├── main.js           entry point + the game loop
    ├── config.js         every tuning number (lanes, speed, gravity, sensitivity)
    ├── utils.js          small helpers
    ├── audio.js          synthesised sound effects
    ├── voice.js          race commentary (spoken calls + captions)
    ├── voices.js         character grunts and whooshes (clips in assets/voices)
    ├── progress.js       player names, badges, workout estimate
    ├── leaderboard.js    talks to the online leaderboard
    ├── world/            3D graphics (Three.js)
    │   ├── assets.js         loads the .glb models, prepares characters, portraits and icons
    │   ├── painterly.js      Arcane-style character shading and painted skin
    │   ├── eyes.js           painted eye decals
    │   ├── post.js           post-processing (bloom, god rays, DOF, grade, grain…)
    │   ├── effects.js        particles (dust, sparkles, jetpack flames)
    │   ├── scene.js          renderer, sky, lights, cameras, split-screen drawing
    │   ├── textures.js       textures painted in code (track, trains, signs)
    │   ├── environment.js    track + buildings, and scrolling them
    │   ├── meshes.js         3D models of obstacles and coins
    │   ├── rig.js            leg bones fitted to each runner so the legs can run
    │   ├── runnerModel.js    the runner character + its animation
    │   └── view.js           syncs 3D objects and cameras with the game state
    ├── game/             game rules (no camera; course.js also places the obstacle models)
    │   ├── state.js          the shared game state + list of states
    │   ├── runner.js         a player's runner: lanes, jump, roll, gravity
    │   ├── course.js         generating obstacles/coins + fairness rules
    │   ├── rng.js            seeded random numbers for the daily challenge
    │   ├── collisions.js     crash and coin detection
    │   └── game.js           start, countdown, crash, game over, scoring
    ├── vision/           body tracking
    │   ├── webcam.js         getting the camera picture
    │   ├── poseModel.js      the AI model that finds 33 body landmarks
    │   ├── tracking.js       shoulders → position, smoothing, who is P1/P2
    │   ├── calibration.js    learning your normal standing position
    │   ├── gestures.js       position → lane / jump / duck  ← the key idea
    │   └── vision.js         runs the tracking steps every frame + the camera fps readout
    └── ui/               HTML on top of the game
        ├── dom.js            cards, toasts, big countdown text
        ├── screens.js        menu, calibration, ready, game-over cards
        ├── hud.js            score/coins and the action chips
        ├── overlay.js        skeleton + threshold lines on the camera preview
        ├── settings.js       sensitivity sliders
        └── input.js          keyboard + buttons
```

### One frame of the game (`src/main.js`)

```
processVision()  webcam frame → pose model → landmarks → lane / jump / duck   (vision/)
update()         physics, move the world, spawn obstacles, check crashes       (game/)
updateView()     move the 3D models and cameras to match                       (world/)
updateHud()      update score, coins, distance                                 (ui/)
render()         draw the picture (once per player)                            (world/scene.js)
```

This repeats about 60 times a second. The keyboard and the camera both call the same actions in `game/runner.js` (`setLane`, `jump`, `roll`/`startDuck`), so the rest of the game doesn't care which one you used.

### Where each concept lives

| Concept | File |
|---|---|
| Game loop, frame time (`dt`) | `main.js` |
| The world moves, not the player | `world/environment.js` → `scrollWorld` |
| Gravity and jumping | `game/runner.js` → `updateRunner` |
| Random levels that are always beatable | `game/course.js` → `makeRow`, `trainConflict` |
| Bounding-box collisions | `game/collisions.js` |
| Game states (menu → playing → over) | `game/state.js`, `game/game.js` |
| AI pose detection (33 landmarks) | `vision/poseModel.js` |
| Smoothing noisy data | `vision/tracking.js` → `updatePeople` |
| Calibration / baseline | `vision/calibration.js` |
| Thresholds, hysteresis, "fire once" triggers | `vision/gestures.js` |
| Telling two people apart | `vision/tracking.js` → `assignPeople` |
| Split screen | `world/scene.js` → `render` |

