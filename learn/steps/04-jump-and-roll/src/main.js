// Steps 3–4: a runner you control with the keyboard.
//   every frame: update the runner → scroll the world → move the 3D model + camera → draw
import { TRACK_OFFSETS } from './config.js';
import { resize, render } from './world/scene.js';
import { buildEnvironment, scrollWorld } from './world/environment.js';
import { updateView } from './world/view.js';
import { game } from './game/state.js';
import { runners, updateRunner } from './game/runner.js';
import { setupInput } from './ui/input.js';

buildEnvironment(TRACK_OFFSETS);
setupInput();
window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const r of runners) updateRunner(r, dt);
  scrollWorld(game.speed * dt);
  updateView(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__bodyRush = { game, runners };
