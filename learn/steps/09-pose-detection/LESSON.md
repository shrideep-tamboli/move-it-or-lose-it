# Step 9 · AI pose detection

> **You'll build:** an AI model that finds your body in the webcam picture, draws your skeleton on the preview, and tracks one smooth "control point" between your shoulders.  
> **Time:** about 60–90 minutes  
> **Starts from:** `learn/steps/08-webcam/` (or your own step 8 project)  
> **Reference checkpoint:** `learn/steps/09-pose-detection/`

## 1. Learn the idea

To the computer, your webcam picture is just a grid of coloured pixels (step 8). So how can the game find you?

We use an **AI pose model**. It is a **neural network**: a huge maths recipe with millions of adjustable numbers. To make it, people collected lots of photos of people, and humans marked by hand where every joint was. Photos with the answers marked on them are called **labelled training data**. During **training**, the network guessed the joints, was told how wrong it was, and nudged its numbers a tiny bit. After an enormous number of rounds, it had learned patterns that let it find joints in photos it has never seen, including yours.

It's like learning to recognise birds from a picture book. Nobody gives you a rule for "robin". You look at lots of labelled pictures until you just *know*.

Our model (MediaPipe Pose Landmarker) gives back **33 landmarks** for each person it finds. Each landmark has an x and a y that are **fractions of the image**: x = 0 is the left edge, x = 1 the right edge, y = 0 the top, y = 1 the bottom. These are **normalised coordinates**. They mean the same thing whatever size the picture is.

```
(0,0) ──────────── x ────────────► (1,0)
  │            o   nose (landmark 0)
  │     12 ●───┼───● 11   shoulders (11 = your left, which appears on the image's right)
  y            ◉          our control point: the middle of the shoulders
  ▼
(0,1)
```

The model only makes a **best guess**, and it reports how **confident** it is. We tell it to ignore people it is less than 50% sure about. It can still be wrong, for example in dim light, against a busy background, or when you're partly out of frame.

The model runs **on your own computer**, inside the browser. It uses the graphics chip (**GPU**) if it can, and the main processor (CPU) if not. The model file (about 6 MB) is downloaded once. Your video is never uploaded.

We boil you down to one **control point**: the middle of your shoulders. We also measure your **shoulder width**. It looks bigger when you're closer, so later it becomes our ruler. We measure x in **image heights** (multiplied by the picture's width ÷ height), so sideways and up use the same unit.

Two more tricks:

- **Mirroring:** we flip x so that when you move to *your* right, the dot moves right, like a mirror.
- **Smoothing:** the guesses jitter a little every frame. So each frame we move the dot only *part of the way* towards the new reading. This is an **exponential moving average**. Think of a camera operator who follows you smoothly instead of jerking at every twitch.

### Try it without a computer

**Be the labeller (10 minutes).** Your teacher hands out printed photos of people in different poses (running, jumping, one with an arm hidden behind a friend, one in dim light).

1. With a coloured pen, mark 11 joints on each person: nose, both shoulders, elbows, wrists, hips and knees. Join them into a stick figure.
2. Swap with a partner and compare. Did you put the dots in exactly the same places? Those small differences are like the model's frame-to-frame **jitter**.
3. On the photo with a hidden arm, where did you put the wrist? You *guessed*. The model guesses too.
4. With a ruler, find the point halfway between the two shoulders. Measure how far it is from the left edge and the top, and divide each by the photo's height. You've just worked out the control point in image heights.

## 2. Design it in your own words

Write your answers down before you open the coding agent.

1. Which two landmarks do you need for the control point? How do you work out the point exactly halfway between two points?
2. The model's x goes from 0 (left of the camera image) to 1 (right). The camera faces you, so when you step to *your* right, which way does the raw x change? What will you do so the dot moves the same way you do?
3. The guesses jump around a little every frame. Describe in words how you could make the dot move smoothly. What goes wrong if you smooth *too* much?
4. What should happen when nobody is in view? And when the computer's graphics chip can't run the model?
5. Your project has `vision/` (camera and tracking) and `ui/` (things drawn on screen). Which folder should each job go in: loading the model, turning landmarks into a control point, drawing the skeleton?

**Turning it into a prompt.** Use your answers as the main part of your prompt. Say what the player should *see*, not just what code you want. Ask the agent to build only this step: no calibration or gestures yet.

Prompt hints. A good prompt for this step mentions:

- MediaPipe **Pose Landmarker** (the `tasks-vision` package), running in the browser in **VIDEO** mode, with the model addresses kept in `config.js`
- trying the **GPU** first and falling back to the **CPU**
- running the model only when the webcam has a **new frame**
- which landmark numbers you need (nose 0, shoulders 11 and 12, wrists 15 and 16)
- the control point: middle of the shoulders, **mirrored**, in **image heights**, plus shoulder width
- **smoothing** with a number between 0 and 1 (and that you want to tinker with it)
- drawing the skeleton and the dot on a canvas on top of the mirrored video, and showing the numbers under the preview
- a loading message while the ~6 MB model downloads, and an error message if it fails

## 3. Build it with your coding agent

These are the files that change in the checkpoint compared with step 8:

| File | New or changed | What it does |
|---|---|---|
| `src/vision/poseModel.js` | New | `loadPoseModel` sets up MediaPipe (GPU, with CPU fallback). `detectPoses` runs it on the newest video frame. `LM` names the landmark numbers we use. |
| `src/vision/tracking.js` | New | The `people` list, `shoulderSummary` (landmarks → x, y, width), `assignPeople` (which person is which player) and `updatePeople` (presence and smoothing). |
| `src/ui/overlay.js` | New | `drawOverlay` draws the skeleton (`BONES`, `JOINTS`) and the control-point dot on the `#ov` canvas. |
| `src/vision/vision.js` | Changed | After the camera starts, loads the pose model. New `processVision` runs every frame: detect → assign → smooth → draw, then writes the numbers under the preview. |
| `src/main.js` | Changed | Calls `processVision(now)` at the start of every frame. Adds `people` to `window.__bodyRush`. |
| `index.html` | Changed | Page title only. |

> **Heads-up:** the checkpoint's `tracking.js` and `overlay.js` already contain some code for later steps (calibration fields like `base`, lane and jump/duck lines, and two-player matching in `assignPeople`). Your agent doesn't need to write those yet. Skip them when you read the checkpoint.

**What you should see.** In your project folder, run `python3 -m http.server 8765` and open http://localhost:8765/ in Chrome. Click **Start with camera** and allow the camera.

- A loading card says "Loading pose model…" (the first time takes a few seconds).
- Then a card says **"Pose tracking is on 🦴"**.
- In the camera preview, a white stick figure with yellow joint dots follows you. A big blue dot sits between your shoulders.
- Under the preview you see numbers like `shoulders  x 0.68  y 0.42  width 0.15`. Step left and right, and x changes. Crouch, and y gets bigger. Walk closer, and width gets bigger.
- Walk out of view and it says `no person detected`.
- "Play with keyboard" still works as before.

> **Stuck?**
> - Compare your files with the checkpoint, e.g. `diff -r my-body-rush/src learn/steps/09-pose-detection/src`, and ask your agent to explain the differences.
> - Open the browser console (View → Developer → JavaScript Console) and read the first red error together with your agent.
> - Still stuck? Back up your folder, copy `learn/steps/09-pose-detection/` as your project, and carry on from there.

## 4. Read and explain

Answer in writing, using the checkpoint code (or your own, if it's similar).

1. Open `src/vision/poseModel.js` and find `loadPoseModel`. Look at the two lines starting with `try` and `catch`. What happens on a computer where the GPU version fails? Why try the GPU first?
2. In `detectPoses`, the function returns `null` when `video.currentTime === lastVideoTime`. What does that mean, and why is it a waste to run the model in that case? (Hint: the game loop runs about 60 times a second; a webcam usually gives about 30 pictures a second.)
3. Open `src/vision/tracking.js` and find `shoulderSummary`. The middle of the shoulders would be `(L.x + R.x) / 2`. Why does the code use `(2 - L.x - R.x) / 2` instead? What does multiplying by `a` (`camInfo.aspect`) do?
4. In the same function, `w` uses `Math.hypot`. What is it measuring, and why will it be a useful "ruler" in the next steps?
5. Find `updatePeople`. Explain `p.s.x += (d.raw.x - p.s.x) * 0.55;` in your own words. What would happen with `1` instead of `0.55`? With `0`? Why do you think width uses the much smaller `0.2`?
6. Open `src/ui/overlay.js`. In `BONES`, what does the pair `[11, 13]` join? Why does `px` use `(1 - q.x) * W` instead of `q.x * W`? (Hint: look at `#camwrap video` in `styles.css`.)

## 5. Tinker

For each one: change it, **predict** what will happen, write your prediction down, then test it. Change it back afterwards.

1. **Less smoothing, more smoothing.** In `src/vision/tracking.js` → `updatePeople`, change the x smoothing factor from `0.55` to `0.1`. Move side to side quickly. Then try `1`.
2. **A fussier model.** In `src/vision/poseModel.js` → `loadPoseModel`, change all three confidence values (`minPoseDetectionConfidence`, `minPosePresenceConfidence`, `minTrackingConfidence`) from `0.5` to `0.9`. Try standing half out of frame, or turn the lights down. Then try `0.2`.
3. **Forget to mirror.** In `src/ui/overlay.js`, change `const px = (q) => (1 - q.x) * W` to `const px = (q) => q.x * W`. Wave your right arm.
4. **A steadier ruler.** In `updatePeople`, change the width factor from `0.2` to `1`. Watch the `width` number under the preview while you stand still.

## 6. Checkpoint ✓

- [ ] "Start with camera" shows the loading card, then "Pose tracking is on 🦴".
- [ ] A skeleton follows my body on the mirrored camera preview.
- [ ] The big dot stays between my shoulders and moves the same way I do.
- [ ] The numbers under the preview change sensibly: x when I step sideways, y when I crouch, width when I move closer.
- [ ] It says "no person detected" when I leave the picture.
- [ ] The keyboard game still works.
- [ ] I can explain what labelled training data is, and why the video never leaves my computer.

## Words to know

- **Neural network:** a big maths recipe with millions of adjustable numbers that learns patterns from examples.
- **Labelled training data:** example photos where people have marked the right answers by hand.
- **Landmark:** one point the model finds on your body, such as a shoulder or a wrist. This model finds 33.
- **Confidence:** how sure the model is about its guess, from 0 (not at all) to 1 (completely).
- **Normalised coordinates:** positions given as fractions of the picture (0 to 1), so they don't depend on its size.
- **Mirroring:** flipping left and right so the screen moves like a mirror.
- **Jitter:** small, random jumps in a measurement from one frame to the next.
- **Exponential moving average:** smoothing by moving only part of the way towards each new reading.

<details>
<summary>Answer key (for teachers)</summary>

**Section 4**

1. `createFromOptions(vision, options('GPU'))` is tried first. If it throws (no suitable graphics support), the `catch` runs and builds the same model with `delegate: 'CPU'`. The GPU does many small sums at the same time, so it is much faster. The CPU is slower but works almost everywhere.
2. `currentTime` is the timestamp of the video frame on show. If it hasn't changed since last time, the camera hasn't delivered a new picture yet. Running the model again would give the same answer and waste time. `processVision` sees `null` and simply returns. (`video.readyState < 2` similarly means "no picture yet".)
3. `(L.x + R.x) / 2` is the middle as a fraction of the width. Mirroring a fraction means `1 − value`, and `1 − (L.x + R.x) / 2 = (2 − L.x − R.x) / 2`. Multiplying by the aspect ratio (e.g. 640 ÷ 480 ≈ 1.33) turns "fraction of the width" into "image heights", so x and y use the same unit. x then runs from 0 to about 1.33 instead of 0 to 1.
4. It's the straight-line distance between the two shoulders (Pythagoras), with the x part also scaled into image heights. It is bigger when you're close to the camera and smaller when you're far away, just like every movement you make. So measuring movements *in shoulder-widths* works at any distance (step 10).
5. Each frame, the dot moves 55% of the gap between where it is and the new reading. `1` = jump straight to each reading (no smoothing, jittery). `0` = never move. Width uses `0.2` because your distance to the camera changes slowly, and a ruler must be very steady. (y uses a quicker `0.65` so jumps feel responsive.)
6. Landmark 11 is the left shoulder and 13 the left elbow, so it draws the upper arm. The video is flipped with `transform: scaleX(-1)` in CSS, so the drawing must be flipped too, or the skeleton would sit on the wrong side.

**Section 5**

1. With `0.1` the dot lags behind and "floats" after you. With `1` it follows instantly but shakes even when you stand still.
2. With `0.9` the model drops you more often ("no person detected"), especially half out of frame or in dim light. With `0.2` it keeps tracking in harder conditions but may make odd guesses, and occasionally "finds" a person in a coat or poster.
3. The skeleton moves the *opposite* way to you and no longer lines up with the video. The blue dot stays correct, because its mirroring happens in `shoulderSummary`, so the dot and skeleton come apart.
4. The width number flickers in the second decimal place even when standing still. That's why the real code smooths it so strongly.
</details>
