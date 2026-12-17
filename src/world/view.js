// Per-frame visual sync: put every 3D object where the game state says it is, and move the cameras.
import * as THREE from 'three';
import { CAMERA_VIEW, MAX_SPEED, START_SPEED, PLAYER_COUNT } from '../config.js';
import { game } from '../game/state.js';
import { runners, isDucking } from '../game/runner.js';
import { updateCourseMeshes } from '../game/course.js';
import { animateRunnerModel } from './runnerModel.js';
import { updateEffects } from './effects.js';

const runnerPos = (t) => ({ x: runners[t].ox + runners[t].x, y: runners[t].y });
const chasePos = new THREE.Vector3(), chaseLook = new THREE.Vector3(), menuPos = new THREE.Vector3(), menuLook = new THREE.Vector3();
const look = new THREE.Vector3();

const rootPos = new THREE.Vector3(), camDir = new THREE.Vector3();
const root = (r) => rootPos.set(r.ox + r.x, r.y + 1.2, 0);

export function updateView(dt) {
  updateCourseMeshes(dt, runnerPos);
  updateEffects(dt, game.dz || 0);

  for (const r of runners) {
    if (!r.model) continue;
    animateRunnerModel(r, dt, { state: game.state, speed: game.speed, ducking: isDucking(r) });

    // Chase camera: follows the runner sideways, rises with ramps/roofs/jetpack, shakes after a crash.
    const cam = r.cam;
    r.menuBlend = (r.menuBlend ?? 1) + ((game.state === 'menu' ? 1 : 0) - (r.menuBlend ?? 1)) * Math.min(1, dt * 2.2);
    r.camGround = (r.camGround ?? 0) + (Math.max(r.ground, r.jetT > 0 ? r.y - 2.6 : 0) - (r.camGround ?? 0)) * Math.min(1, dt * 4);
    const jumpPart = r.y - r.ground;
    r.camX = (r.camX ?? r.ox) + (r.ox + r.x * 0.55 - (r.camX ?? r.ox)) * Math.min(1, dt * 6);
    chasePos.set(r.camX, CAMERA_VIEW.y + r.camGround * 0.92 + jumpPart * CAMERA_VIEW.yFollow, CAMERA_VIEW.z);
    chaseLook.set(r.ox + r.x * 0.4, 1.3 + r.camGround * 0.85 + jumpPart * CAMERA_VIEW.lookFollow, -9);
    // Menu close-up: low, in front of the runner (who turns to face us), framed on the right third.
    const t = performance.now() / 1000;
    const side = PLAYER_COUNT === 2 ? 0 : 1;
    menuPos.set(r.ox + r.x - 0.35 * side + Math.sin(t * 0.25) * 0.15, 1.35 + r.y, 3.6 + Math.sin(t * 0.18) * 0.1);
    menuLook.set(r.ox + r.x - 1.15 * side, 1.12 + r.y, 0);
    const b = r.menuBlend * r.menuBlend * (3 - 2 * r.menuBlend);
    cam.position.lerpVectors(chasePos, menuPos, b);
    look.lerpVectors(chaseLook, menuLook, b);
    if (r.shake > 0) {
      r.shake = Math.max(0, r.shake - dt);
      cam.position.x += (Math.random() - 0.5) * r.shake * 0.6;
      cam.position.y += (Math.random() - 0.5) * r.shake * 0.6;
    }
    cam.lookAt(look);

    // A slightly wider lens at high speed adds a sense of rush.
    const rush = game.state === 'playing' ? (game.speed - START_SPEED) / (MAX_SPEED - START_SPEED) : 0;
    const fov = (cam.userData.baseFov + rush * 7 + (r.jetT > 0 ? 4 : 0)) * (1 - b) + 34 * b;   // ~50mm look on the menu
    cam.userData.post = { menu: b > 0.5, focus: Math.max(0.5, root(r).sub(cam.position).dot(cam.getWorldDirection(camDir))), speed: rush };
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 2); cam.updateProjectionMatrix(); }
  }
}
