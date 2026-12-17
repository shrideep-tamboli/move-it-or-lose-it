// Step 6: crashes, coins, score and sound.
//   every frame: update the game (physics, obstacles, collisions) → move 3D objects → update numbers → draw
import { TRACK_OFFSETS } from './config.js';
import { resize, render } from './world/scene.js';
import { buildEnvironment } from './world/environment.js';
import { updateView } from './world/view.js';
import { game } from './game/state.js';
import { runners } from './game/runner.js';
import { course } from './game/course.js';
import { update, resetRun } from './game/game.js';
import { updateHud } from './ui/hud.js';
import { setupInput } from './ui/input.js';
import { showCard } from './ui/dom.js';

buildEnvironment(TRACK_OFFSETS);
setupInput();
window.addEventListener('resize', resize);
resize();
resetRun();
showCard('<h2>Body Rush</h2><p>Press <kbd>Space</kbd> to start running.</p>');

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  updateView(dt);
  updateHud();
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__bodyRush = { game, runners, course };
