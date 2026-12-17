// Per-frame visual sync: put every 3D object where the game state says it is, and move the cameras.
import { CAMERA_VIEW } from '../config.js';
import { game } from '../game/state.js';
import { runners, isDucking } from '../game/runner.js';
import { updateCourseMeshes } from '../game/course.js';
import { animateRunnerModel } from './runnerModel.js';

export function updateView(dt) {
  updateCourseMeshes(dt);

  for (const r of runners) {
    animateRunnerModel(r, dt, { state: game.state, speed: game.speed, ducking: isDucking(r) });

    // Chase camera: follows the runner sideways and a little upwards, with shake after a crash.
    const cam = r.cam;
    const targetX = r.ox + r.x * 0.55;
    cam.position.x += (targetX - cam.position.x) * Math.min(1, dt * 6);
    cam.position.y = CAMERA_VIEW.y + r.y * CAMERA_VIEW.yFollow;
    cam.position.z = CAMERA_VIEW.z;
    if (r.shake > 0) {
      r.shake = Math.max(0, r.shake - dt);
      cam.position.x += (Math.random() - 0.5) * r.shake * 0.6;
      cam.position.y += (Math.random() - 0.5) * r.shake * 0.6;
    }
    cam.lookAt(r.ox + r.x * 0.4, 1.3 + r.y * CAMERA_VIEW.lookFollow, -9);
  }
}
