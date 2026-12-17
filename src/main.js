// Entry point: builds the world, wires up input, and runs the game loop (about 60 times a second).
//
//   every frame:  read the camera → update the game → move 3D objects → update numbers → draw
//
import { TRACK_OFFSETS, settings } from './config.js';
import { resize, render } from './world/scene.js';
import { buildEnvironment } from './world/environment.js';
import { updateView } from './world/view.js';
import { game } from './game/state.js';
import { runners, initRunnerModels, givePower, changeCharacter } from './game/runner.js';
import { loadAssets } from './world/assets.js';
import { course } from './game/course.js';
import { update, resetRun } from './game/game.js';
import { processVision } from './vision/vision.js';
import { people } from './vision/tracking.js';
import { readGestures } from './vision/gestures.js';
import { updateHud } from './ui/hud.js';
import { buildSettingsPanel } from './ui/settings.js';
import { setupInput } from './ui/input.js';
import * as screens from './ui/screens.js';
import { updateMusic } from './audio.js';
import { updateVoice } from './voice.js';
import { records } from './game/game.js';

buildSettingsPanel();
setupInput();
window.addEventListener('resize', resize);
resize();

// The 3D models have to arrive before the world can be built.
screens.loading('Loading the city…', 'Trains, runners and coins are on their way.', 0);
try {
  await loadAssets((f) => screens.loading('Loading the city…', 'Trains, runners and coins are on their way.', Math.round(f * 100)));
} catch (err) {
  console.error(err);
  screens.loadFailed();
  throw err;
}
buildEnvironment(TRACK_OFFSETS);
initRunnerModels();
resetRun();
screens.menu();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);   // seconds since last frame (capped if the tab was asleep)
  last = now;
  updateMusic(game.state === 'playing' && !document.hidden, game.ai.rating);
  processVision(now);    // vision/vision.js — webcam → pose → actions
  update(dt, now);       // game/game.js     — physics, spawning, collisions, game states
  updateVoice(now, records.best);
  updateView(dt);        // world/view.js    — move 3D models + cameras to match
  updateHud(dt);         // ui/hud.js        — score, coins, distance, power-ups
  render();              // world/scene.js   — draw the frame (one view per player)
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Handy for poking at the game from the browser console.
window.__bodyRush = {
  game, runners, course, people, settings, readGestures, givePower, changeCharacter,
  step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) { update(dt, performance.now()); updateView(dt); } render(); },   // fast-forward (testing)
};
