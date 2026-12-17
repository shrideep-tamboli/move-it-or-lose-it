// Step 5: obstacles and coins appear — but nothing stops you yet (you're a ghost!).
//   every frame: update the runner → speed up → move forward → add/remove obstacles → draw
import { TRACK_OFFSETS, MAX_SPEED, ACCEL } from './config.js';
import { resize, render } from './world/scene.js';
import { buildEnvironment, scrollWorld } from './world/environment.js';
import { updateView } from './world/view.js';
import { game } from './game/state.js';
import { runners, updateRunner } from './game/runner.js';
import { course, resetCourse, spawn, cleanup } from './game/course.js';
import { setupInput } from './ui/input.js';

buildEnvironment(TRACK_OFFSETS);
setupInput();
window.addEventListener('resize', resize);
resize();
resetCourse();
spawn();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const r of runners) updateRunner(r, dt);
  game.speed = Math.min(MAX_SPEED, game.speed + ACCEL * dt);
  const dz = game.speed * dt;
  game.d += dz;            // total distance run
  scrollWorld(dz);
  spawn();                 // keep the course filled in ahead
  cleanup();               // forget things we've passed
  updateView(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__bodyRush = { game, runners, course };
