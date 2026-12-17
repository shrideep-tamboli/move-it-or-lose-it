// Step 2: an endless world. The runner will stay still — the world scrolls towards the camera.
import { TRACK_OFFSETS, START_SPEED } from './config.js';
import { resize, render } from './world/scene.js';
import { buildEnvironment, scrollWorld } from './world/environment.js';

buildEnvironment(TRACK_OFFSETS);
window.addEventListener('resize', resize);
resize();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  scrollWorld(START_SPEED * dt);   // distance = speed × time
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
