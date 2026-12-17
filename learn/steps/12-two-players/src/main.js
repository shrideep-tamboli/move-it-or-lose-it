// Entry point: builds the world, wires up input, and runs the game loop (about 60 times a second).
//
//   every frame:  read the camera → update the game → move 3D objects → update numbers → draw
//
import { TRACK_OFFSETS, settings } from './config.js';
import { resize, render } from './world/scene.js';
import { buildEnvironment } from './world/environment.js';
import { updateView } from './world/view.js';
import { game } from './game/state.js';
import { runners } from './game/runner.js';
import { course } from './game/course.js';
import { update, resetRun } from './game/game.js';
import { processVision } from './vision/vision.js';
import { people } from './vision/tracking.js';
import { readGestures } from './vision/gestures.js';
import { updateHud } from './ui/hud.js';
import { buildSettingsPanel } from './ui/settings.js';
import { setupInput } from './ui/input.js';
import * as screens from './ui/screens.js';

buildEnvironment(TRACK_OFFSETS);
buildSettingsPanel();
setupInput();
window.addEventListener('resize', resize);
resize();
resetRun();
screens.menu();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);   // seconds since last frame (capped if the tab was asleep)
  last = now;
  processVision(now);    // vision/vision.js — webcam → pose → actions
  update(dt, now);       // game/game.js     — physics, spawning, collisions, game states
  updateView(dt);        // world/view.js    — move 3D models + cameras to match
  updateHud();           // ui/hud.js        — score, coins, distance
  render();              // world/scene.js   — draw the frame (one view per player)
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Handy for poking at the game from the browser console.
window.__bodyRush = { game, runners, course, people, settings, readGestures };
