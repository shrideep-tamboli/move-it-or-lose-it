# Step 8 · The Webcam

> **You'll build:** a "Start with camera" button that asks permission, then shows a live, mirrored preview of you in the corner of the game.  
> **Time:** about 60–90 minutes  
> **Starts from:** `learn/steps/07-game-flow/`  
> **Reference checkpoint:** `learn/steps/08-webcam/`

## 1. Learn the idea

You see yourself on screen. The computer doesn't see "you" at all. It sees a **grid of tiny coloured squares** called **pixels**. Each pixel is just three numbers: how much red, green and blue (0 to 255). A 640 × 480 picture is 307,200 pixels, almost a million numbers!

```
  a tiny 6 × 4 "image"            what the computer stores
  . . # # . .                     (255,255,255) (255,255,255) (20,20,20) …
  . # . . # .                     (255,255,255) (20,20,20)   (255,255,255) …
  . . # # . .                     …
```

A video is a flip book: a new picture many times per second. That's the **frame rate**, measured in **frames per second (fps)**. Webcams usually give about 30 fps. Our game loop draws about 60 fps. Later, an AI will search every frame for your body. For now, we just get the pictures flowing.

In the browser, you ask for the camera with **`getUserMedia`**. The browser then asks **you** with a pop-up: *Allow camera?* A web page can never turn on your camera secretly. You're always in charge, and you can switch it off again with the camera icon in the address bar.

**Privacy matters.** In Body Rush, the video goes from the camera into a `<video>` element on your own page, and that's it. There's no code that uploads, records or saves it. The video never leaves your computer.

Browsers are strict about *which* pages may even ask. Only **secure contexts** are allowed: pages served over `https://`, or from **`http://localhost`** (your own computer). Why? Plain `http://` across a network can be read and changed on the way, so someone could slip in spy code. Localhost never leaves your machine, so it's trusted. That's why we always run `python3 -m http.server` and open `http://localhost:8765`.

Last, the **mirror**. A camera shows you as others see you. Raise your right hand and it appears on the *left*. That feels wrong when you're trying to move! So we flip the *preview* left-to-right, like a bathroom mirror. Important: only the picture on screen is flipped. The pixels the computer gets are unchanged.

### Try it without a computer

**Be the camera (pairs, 10 minutes).** Each of you gets a 6 × 6 grid on squared paper.

1. Secretly colour in a simple picture: a smiley, an arrow or a letter. Use only black squares.
2. Read it to your partner as numbers only, row by row: `0` for white, `1` for black. Don't tell them what it is!
3. Your partner draws the grid from your numbers. Does the picture match? That's exactly what the computer gets: numbers, not "a smiley".
4. Now, maths time: one 640 × 480 colour frame uses 3 numbers per pixel. How many numbers is that? How many per second at 30 fps?
5. Mirror check: stand facing your partner and both raise your right hand. Which side is it on for them? That's why we flip the preview.

## 2. Design it in your own words

Write your answers before you open the agent.

1. What should happen, step by step, from clicking "Start with camera" to seeing yourself? Include the moment the browser asks permission.
2. List everything that could go wrong (you click Block, there's no camera, the page isn't on localhost). What should the player see each time? Can they still play?
3. Should the preview be mirrored? Should the *game* get the mirrored picture or the original? Explain why.
4. What should the page say to the player about privacy, and where?
5. Which new folder should the camera code go in? Which existing files need a small change (HTML, the menu card, the buttons)?

**Turning it into a prompt.** Use your step-by-step answer from question 1 as the core of your prompt. A good prompt for this step mentions:

- a "Start with camera" button on the menu, *and* keeping "Play with keyboard"
- asking for the camera with `getUserMedia` (video only, no microphone) and showing it in a `<video>` element in a corner panel
- mirroring the preview only (a CSS flip), not the real pixels
- a loading card while waiting, and a friendly error message on the menu if it fails
- showing the camera's size in pixels on the preview
- a note on the menu that nothing is uploaded, and "never upload, record or save camera images"
- new files in `src/vision/`, and that it must be run from `http://localhost`
- "Only this step: no AI or body tracking yet."
- "Explain each function, and what `async` and `await` mean here."

## 3. Build it with your coding agent

These are the files that should be new or changed compared with step 7:

| File | New or changed | What it does |
|---|---|---|
| `src/vision/webcam.js` | **New** | `startWebcam(video, size)`: asks for the camera, plays it in the `<video>`, returns its aspect ratio |
| `src/vision/vision.js` | **New** | `startCamera()`: shows the loading card, calls `startWebcam`, shows the preview and its size, or goes back to the menu with an error |
| `src/ui/screens.js` | Changed | Menu gets "Start with camera", "Play with keyboard", an error line and a privacy note. New `loading()` and `cameraReady()` cards. |
| `src/ui/input.js` | Changed | Adds `camera: startCamera` to the `BUTTONS` table |
| `src/config.js` | Changed | Tidied into groups. Adds `WEBCAM_SIZE` (640 × 480 for one player), plus a few numbers for later steps you can ignore for now. |
| `index.html` | Changed | Adds the `#side` panel with `#camwrap`: the `<video id="video">`, an overlay `<canvas id="ov">` (used next step) and the `#camtag` label |

(The mirror flip is already in `styles.css`: `#camwrap video { … transform: scaleX(-1); … }`.)

**Run it.** In your project folder, run `python3 -m http.server 8765` and open http://localhost:8765/ in Chrome. You should see:

- a menu with **Start with camera** and **Play with keyboard**, plus *"The camera feed stays in your browser — nothing is uploaded."*
- clicking Start shows **Starting camera…**, and Chrome asks to use your camera
- after you click Allow: a live preview of you in the top-right corner, flipped like a mirror, with a label like `640 × 480 pixels · aspect 1.33`
- a **Camera is on 🎥** card. The game itself is still played with the keyboard.
- if you click Block: back to the menu with a red "Camera unavailable…" message, and keyboard play still works

> **Stuck?** Compare with `learn/steps/08-webcam/`, starting with `webcam.js`. Check the console (View → Developer → JavaScript Console) for errors. If Chrome never asks for permission on a Mac, check System Settings → Privacy & Security → Camera → Chrome. If you're really stuck, copy the checkpoint folder and carry on.

## 4. Read and explain

1. Open `src/vision/webcam.js` and find `startWebcam`. Which line makes the browser show the permission pop-up? What does `audio: false` mean, and why is it the right choice for this game?
2. At the top of `startWebcam`, the code checks `navigator.mediaDevices?.getUserMedia`. When would this be missing? Read the error message the code throws. What does it tell the player to do?
3. After `video.srcObject = stream` and `await video.play()`, why might the code still need to wait for `'loadedmetadata'`? What is `video.videoWidth` before that?
4. Open `src/vision/vision.js` and find `startCamera`. Follow the `try … catch`. What does the player see if they click **Block**? Which state is the game in afterwards?
5. Find where the preview is mirrored. (Hint: it isn't in JavaScript. Search `styles.css` for `scaleX`.) Does the mirror change the pixels the computer receives? Why does that matter for the next steps?
6. In `index.html` the camera panel has `class="cam-only"`, and `styles.css` has `body:not(.camera-on) .cam-only { display: none !important; }`. Which line in `vision.js` makes the panel appear? Why hide it before then?

## 5. Tinker

Predict first, then test. Change it back afterwards.

1. In `src/config.js`, change the one-player `WEBCAM_SIZE` from `{ width: 640, height: 480 }` to `{ width: 320, height: 240 }`. Watch the label on the preview. Does the picture look different?
2. In `styles.css`, find `#camwrap video` and delete `transform: scaleX(-1);`. Wave your right hand.
3. Once the camera is on, type this in the console: `document.getElementById('video').srcObject.getVideoTracks()[0].getSettings()`. Find `width`, `height` and `frameRate`. Work out how many pixels arrive every second.
4. Find your computer's network address (for example `192.168.1.20`) and open `http://192.168.1.20:8765/` instead of localhost. Click Start with camera. What happens, and why?

## 6. Checkpoint ✓

- [ ] The menu has "Start with camera" and "Play with keyboard"
- [ ] Clicking Start makes Chrome ask for camera permission
- [ ] After Allow, a mirrored live preview appears with its size in pixels
- [ ] After Block, a clear error appears and keyboard play still works
- [ ] The page tells the player that nothing is uploaded
- [ ] I can explain why the camera only works on `http://localhost` or `https://`
- [ ] I can explain what a pixel is and what "30 frames per second" means

**Next step:** an AI model finds your body in those pixels and draws a skeleton over you.

## Words to know

- **Pixel:** one tiny coloured square in an image, stored as red, green and blue numbers.
- **Resolution:** how many pixels wide and tall an image is, like 640 × 480.
- **Frame:** one single picture from a video.
- **Frames per second (fps):** how many new pictures arrive each second.
- **`getUserMedia`:** the browser function that asks to use the camera (or microphone).
- **Permission:** your "yes" or "no" for a website to use something private, like the camera.
- **Secure context:** a page on `https://` or `http://localhost`. Only these may use the camera.
- **Mirror (flip):** showing the picture reversed left-to-right, like a real mirror.

<details>
<summary>Answer key (for teachers)</summary>

**Section 4**

1. `const stream = await navigator.mediaDevices.getUserMedia({ … })`. `audio: false` means don't ask for the microphone. The game doesn't need sound from the player, and you should only ask for what you need (better privacy, and a simpler permission pop-up).
2. It's missing when the page isn't a secure context (for example, opened from a network address like `http://192.168.1.20:8765` over plain `http://`), or in a very old browser. The message says `this browser does not expose the camera here (open the game via http://localhost)`. It tells the player to open the game through localhost.
3. The video's size isn't known until the first information about the stream arrives. Before that, `video.videoWidth` is `0`. Waiting for `loadedmetadata` makes sure the width, height and aspect ratio are real numbers.
4. `getUserMedia` throws an error, the `catch` sets `game.state = 'menu'` and calls `screens.menu(...)` with `Camera unavailable: … You can still play with the keyboard.` shown in red. The game is in the `menu` state, so Space or Play with keyboard still works.
5. `#camwrap video { … transform: scaleX(-1); … }` in `styles.css`. It only changes how the video is *drawn* on screen. The camera's pixels are not flipped. Later, when the code reads positions from the real pixels, left and right are reversed compared with the preview. The tracking code has to remember that.
6. `document.body.classList.add('camera-on');`. Before the camera is on, the panel would just be an empty black box, so it's hidden.

**Section 5**

1. The label shows a smaller size (if the camera supports it), such as `320 × 240`. The preview looks blurrier because it's stretched to the same panel size. `ideal` means "try for this", so some cameras pick the closest size they have.
2. The preview is no longer mirrored. Your right hand appears on the left of the screen, which feels confusing when you try to move.
3. It shows something like `width: 640, height: 480, frameRate: 30`. That's `640 × 480 × 30 = 9,216,000` pixels per second (times 3 for the colour numbers). The exact values depend on the camera.
4. The red "Camera unavailable: this browser does not expose the camera here (open the game via http://localhost)…" message appears. A network address over plain `http://` isn't a secure context, so Chrome hides `navigator.mediaDevices` entirely. The game itself still loads and works with the keyboard.
</details>
