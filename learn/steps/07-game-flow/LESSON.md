# Step 7 · Game Flow: Menu, Countdown, Pause and Game Over

> **You'll build:** a proper game flow, with a menu, a 3-2-1 countdown, pause, a game-over card and a best score that's saved after you close the page.  
> **Time:** about 60–90 minutes  
> **Starts from:** `learn/steps/06-crashes-and-coins/`  
> **Reference checkpoint:** `learn/steps/07-game-flow/`

## 1. Learn the idea

A game isn't always "playing". Sometimes it shows a menu, sometimes it counts down, sometimes it's paused. The same key can mean different things. Space starts the game on the menu, but makes you jump while you're running.

To keep this tidy, we use a **state machine**. The game is always in exactly **one state**, stored in `game.state`. **Events** (pressing a key, crashing, a timer running out) move it from one state to another along fixed arrows called **transitions**.

Think of a microwave. It can be *waiting*, *cooking*, *paused* (door open) or *done* (beep!). Pressing Start does nothing while the door is open. Opening the door while cooking pauses it. Every button press means "what should happen *in the state I'm in now*?"

Here is our game's state machine:

```
          Space / Play               3 seconds             crash
  menu ───────────────► countdown ───────────► playing ──────────► crashed
                          ▲   ▲                  │                    │ 1.2 s
                          │   └── Resume ── paused ◄── P / Esc        ▼
                          └──────── Space / Run again ─────────────  over
```

Each frame, the code looks at the state and does only what that state needs. The world moves only in `playing`. The countdown ticks only in `countdown`. In `paused`, nothing moves at all. That's what makes pause work: we simply don't move anything.

Resuming doesn't jump straight back to `playing`. It goes through the countdown again, so you get a moment to get ready. Fair!

The menu and game-over messages are plain **HTML cards** that float on top of the 3D canvas. HTML is great for text and buttons. Three.js is great for 3D. We use each for what it's good at.

Finally, the **best score**. Normal variables are wiped when you reload the page. The browser gives each website a small notebook called **localStorage** that survives reloads. We write the best score there under a name (a **key**). It stays in *this* browser on *this* computer only. Nothing is sent anywhere.

### Try it without a computer

**Be the game (whole class, 10 minutes).** Draw five big circles on the board or the floor: *menu, countdown, playing, paused, crashed/over*. Draw arrows between them and label each arrow with its event ("Space", "3 seconds", "crash", "P").

One student is **the game** and stands in *menu*. Others call out events. The game may only move along an arrow that has that label, starting from where they're standing. If there's no arrow, they stay put and say "nothing happens!"

Try tricky ones: call "P" during the menu. Call "Space" while playing. Call "crash" while paused. Then ask: which state did you spend the most time in? Which states let the runner move?

## 2. Design it in your own words

Write your answers before you open the agent.

1. List every state your game needs. For each one, write one sentence about what the player sees and what moves.
2. Draw the state machine with arrows. Label every arrow with the event that causes it.
3. Make a table: for each state, what should **Space** do? What should **P** do?
4. After pausing, should the game go straight back to running? Why or why not?
5. The best score has to survive a page reload. Where can it be stored, and when should it be updated?

**Turning it into a prompt.** Use your state diagram and tables in your prompt. They say exactly what you want. A good prompt for this step mentions:

- the list of states and what causes each change
- a 3-2-1-GO countdown with a beep each second
- pause and resume with P (or Esc), and resume through the countdown
- HTML cards for the menu, pause and game over, with buttons that do the same thing as the keys
- a best score saved in `localStorage` and shown on screen and on the game-over card, with a "New best!" message when you beat it
- a new file for the cards, and that the state changes belong in `game.js`
- "Only this step: no camera yet."
- "Explain how the states connect, and where each transition happens in the code."

## 3. Build it with your coding agent

These are the files that should be new or changed compared with step 6:

| File | New or changed | What it does |
|---|---|---|
| `src/ui/screens.js` | **New** | The HTML cards: `menu()`, `paused()` and `soloGameOver()`, with buttons marked `data-action` |
| `src/game/game.js` | Changed | Adds `records.best`, `startCountdown`, `togglePause`, `gameOver`, and a `countdown` part in `update` |
| `src/ui/input.js` | Changed | A `BUTTONS` table plus a click handler for card buttons; P / Escape calls `togglePause` |
| `src/ui/hud.js` | Changed | Also shows the best score |
| `src/main.js` | Changed | Shows `screens.menu()` at the start instead of the plain card |
| `index.html` | Changed | Adds the BEST box and a `.big` element (`#big0`) for the big countdown numbers |

**Run it.** In your project folder, run `python3 -m http.server 8765` and open http://localhost:8765/ in Chrome. You should see:

- a menu card with the moves and a **Play** button (Space works too)
- big **3 … 2 … 1 … GO!** numbers with beeps before the run starts
- a hint message ("toast") about the keys when you click Play
- **P** or **Esc** pauses, with a **Resume** button. Resuming counts down again.
- after a crash, a card showing SCORE, COINS and BEST, titled **Crashed!** or **New best! 🎉**
- a BEST box at the top. Reload the page: your best score is still there.

> **Stuck?** Compare with `learn/steps/07-game-flow/`. Start with `update()` and `primaryAction()` in `game.js`, since most state bugs live there. If you're really stuck, copy the checkpoint folder and carry on.

## 4. Read and explain

1. Open `src/game/game.js`. Find every place that sets `game.state = …`. Which states can the game actually be in during this step? Which function changes `countdown` into `playing`?
2. Find `primaryAction`. Make a table of what Space does in each state. What does Space do while `crashed`, and why is that sensible?
3. Look at `update`. There's a block for `countdown`, `playing` and `crashed`, but none for `paused`. So what moves while the game is paused? Why does that make pause work?
4. In `startCountdown`, `game.countdown = 3` and `game.lastCount = 4`. In `update`, `n` is `Math.ceil(game.countdown)`. Why does `lastCount` start at 4 and not 3? Why compare `n !== game.lastCount` instead of beeping every frame?
5. Find `records` and `gameOver`. What is the localStorage key? When exactly is it written? Open `src/utils.js` and look at `store`. Why is there a `try … catch` around `localStorage`?
6. Open `src/ui/input.js` and find `BUTTONS`. A card button says `data-action="run"`. Follow what happens when it's clicked. Why does the code call `btn.blur()` afterwards?

## 5. Tinker

Predict first, then test. Change it back afterwards.

1. In `src/game/game.js`, inside `startCountdown`, change `game.countdown = 3` to `game.countdown = 5`.
2. In `src/game/game.js`, inside `update`, change `game.crashT > 1.2` to `game.crashT > 4`.
3. In `src/game/game.js`, change `bigText('GO!', '#ffc531')` to `bigText('RUN!', '#38d97a')`.
4. In `src/game/game.js`, change the key `'bodyrush.best'` to `'bodyrush.best2'` in **both** places it appears. What happens to your BEST? Then open DevTools → Application → Local Storage → `http://localhost:8765` and look at what's saved.

## 6. Checkpoint ✓

- [ ] The game opens on a menu card, not straight into running
- [ ] The Play button and Space both start a 3-2-1-GO countdown with beeps
- [ ] P or Esc pauses everything, and Resume counts down before running again
- [ ] After a crash, the game-over card shows score, coins and best
- [ ] Beating your best says "New best! 🎉"
- [ ] The best score is still there after reloading the page
- [ ] I can draw the state machine from memory and say where each arrow is in the code

**Next step:** we switch on the webcam, the first step towards playing with your body.

## Words to know

- **State:** what the game is doing right now (menu, playing, paused…). It's always exactly one.
- **State machine:** a set of states plus the arrows (transitions) allowed between them.
- **Transition:** a move from one state to another, caused by an event.
- **Event:** something that happens, like a key press, a crash or a timer running out.
- **Countdown:** a timer that counts down to 0 before something starts.
- **localStorage:** a small notebook in the browser that keeps data after you reload or close the page.
- **Key (storage):** the name you save a value under, like `bodyrush.best`.
- **Overlay card:** an HTML box shown on top of the 3D game.

<details>
<summary>Answer key (for teachers)</summary>

**Section 4**

1. `menu` (the starting value in `state.js`), `countdown` (`startCountdown`), `playing`, `paused` (`togglePause`), `crashed` (`crash`) and `over` (`gameOver`). `ready` appears in `primaryAction` and `controlsActive`, but nothing sets it yet. It's used later with the camera. `update` moves countdown → playing when `game.countdown <= 0`.
2. `menu`/`over` (and `ready`) → `startRun()`. `paused` → `startCountdown()`. `playing` → jump. `countdown` and `crashed` → nothing. Ignoring Space while crashed stops you skipping the fall animation, or restarting by accident while you're still trying to jump.
3. Nothing in the world moves: no speed change, no `game.d`, no spawning, no collisions. The runner is frozen too: `update` skips `updateRunner` while `game.state === 'paused'`, so a runner who was mid-jump stays in the air. Pause works because the `playing` block, the only place the world moves, is skipped.
4. On the first frame, `n` is 3. If `lastCount` were 3, `n !== lastCount` would be false and "3" would never show. Starting at 4 makes the first number appear. The comparison makes each number (and beep) happen once, when it changes, not 60 times a second.
5. The key is `'bodyrush.best'`. It's written in `gameOver()`, only when `game.score > records.best`. `store` uses `try … catch` because some browsers (for example private windows) block storage and would throw an error. The wrapper returns the fallback instead of crashing the game.
6. The click handler finds the nearest element with `data-action`, looks up `BUTTONS['run']`, which is `startRun`, and calls it (after `unlockAudio()`). `startRun` resets the run and starts the countdown. `btn.blur()` removes keyboard focus from the button, so a later Space press doesn't "click" it again.

**Section 5**

1. The countdown shows 5, 4, 3, 2, 1, GO!, so it's two seconds longer.
2. After a crash, the game waits 4 seconds before the game-over card appears. It feels slow.
3. The last countdown word becomes green "RUN!".
4. BEST shows 0, because the game now reads a key that doesn't exist yet, so `store.get` returns the fallback 0. In DevTools you can see both `bodyrush.best` (the old value) and, after a game, `bodyrush.best2`. If you change only one of the two places, the best is saved under one key but read from the other.
</details>
