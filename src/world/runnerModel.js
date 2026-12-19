// The runner character: one of the 3D models from assets/characters.glb, animated every frame.
// The models are sculpted mid-stride; world/rig.js gives them a skeleton, and here the whole body is
// posed through a run cycle each frame, plus a bounce, lean, flips and tumbles done by rotating groups.
import * as THREE from 'three';
import { findRig, poseRunner, strideLift } from './rig.js';
import { scene } from './scene.js';
import { characterClone, kitClone } from './assets.js';
import { LANE_X } from '../config.js';
import { fx } from './effects.js';

export function buildRunnerModel(name) {
  const root = new THREE.Group();     // moves around the world (lane + height)
  const turn = new THREE.Group();     // faces the camera on menus, away from it while running
  const pivot = new THREE.Group();    // lean, flips and rolls rotate around the middle of the body
  const mirror = new THREE.Group();   // holds the character model (offset so the pivot sits mid-body)
  pivot.position.y = 0.9;
  mirror.position.y = -0.9;
  root.add(turn); turn.add(pivot); pivot.add(mirror);
  scene.add(root);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.5, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.renderOrder = 1;
  scene.add(shadow);

  // Shield bubble shown while the hoverboard power-up is active.
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0x5fb8ff, emissive: 0x2f8fff, emissiveIntensity: 0.6, transparent: true, opacity: 0.18, depthWrite: false }),
  );
  shield.position.y = 0.95;
  shield.visible = false;
  root.add(shield);

  // Jetpack strapped to the back while that power-up runs.
  const pack = kitClone('jetpack', { height: 0.75 });
  pack.position.set(0, 0.1, 0.32);
  pack.visible = false;
  pivot.add(pack);

  const model = { root, turn, pivot, mirror, shadow, shield, pack, body: null, name: null };
  setCharacter(model, name);
  return model;
}

export function setCharacter(model, name) {
  if (model.name === name && model.body) return;
  if (model.body) model.mirror.remove(model.body);
  model.body = characterClone(name);
  model.legs = findRig(model.body);   // null if the model couldn't be rigged: it then keeps its sculpted pose
  model.legAmt = 0;
  model.mirror.add(model.body);
  model.name = name;
}

const lerp = (a, b, t) => a + (b - a) * t;

// Make the model match the runner's state (r = runner from game/runner.js).
export function animateRunnerModel(r, dt, { state, speed, ducking }) {
  const m = r.model;
  const { root, turn, pivot, mirror, shadow, shield } = m;
  const k = Math.min(1, dt * 10);
  const grounded = r.y <= r.ground + 0.01;
  const air = r.y - r.ground;
  root.position.set(r.ox + r.x, r.y, 0);

  // Turn to face the camera when not racing (menus, game over), and back for the run.
  const facing = ['menu', 'ready', 'over'].includes(state) && !r.crashed ? Math.PI * (state === 'menu' ? 0.94 : 1) : 0;
  turn.rotation.y = lerp(turn.rotation.y, facing, Math.min(1, dt * 5));

  r.fall = r.crashed ? Math.min(1, r.fall + dt * 2.6) : 0;
  const celebrating = (state === 'crashed' || state === 'over') && !r.crashed;
  const running = state === 'playing' && grounded && !r.crashed;

  // One turn of the phase is a full stride (two steps): about 3 steps a second at the start, faster later.
  if (running) r.phase += dt * (6 + speed * 0.3);
  else r.phase += dt * 2.2;
  const stepSin = Math.sin(r.phase);

  // Legs: blend into the running stride on the ground, back to the sculpted leap pose in the air or a roll.
  const strideOn = running && !ducking;
  m.legAmt = lerp(m.legAmt || 0, strideOn ? 1 : 0, Math.min(1, dt * 10));
  if (m.legs) poseRunner(m.legs, r.phase, m.legAmt);

  let bob = 0, leanX = 0, rotX = 0, sq = 1, pivotY = 0.9, sc = 1;
  if (r.crashed) {
    rotX = r.fall * 1.45;            // tip over backwards
    bob = Math.sin(r.fall * Math.PI) * 0.3;
  } else if (ducking) {              // rolling: curl into a spinning ball
    r.spin -= dt * 14;
    rotX = r.spin; pivotY = 0.45; sc = 0.62;
  } else if (!grounded) {
    r.spin = 0;
    if (r.flip) {                    // big jumps (super sneakers, ramp launches) get a front flip
      r.flipT = Math.min(1, r.flipT + dt * 1.6);
      rotX = -Math.PI * 2 * (1 - Math.pow(1 - r.flipT, 2));   // ease-out full turn
    } else {
      rotX = -0.18 + Math.max(-0.35, Math.min(0.3, r.vy * -0.03));
    }
    sq = 1 + Math.max(-0.08, Math.min(0.1, r.vy * 0.012));
    if (r.jetT > 0) { rotX = -0.32; sq = 1; }
  } else {
    r.spin = 0; r.flip = false; r.flipT = 0;
    if (running) {
      // The GLB runners have a baked stride pose rather than a skeletal rig. Animate the
      // whole pose as a soft, continuous gait: push-off, counter-sway and a light landing.
      // Rise and fall with the stride so the planted foot stays on the ground instead of sliding through it.
      bob = m.legs ? strideLift(m.legs, r.phase) * m.legAmt + 0.02 : 0.055 + Math.max(0, stepSin) * 0.105;
      leanX = -0.12 - speed * 0.003 + Math.cos(r.phase) * 0.035;
      sq = 1 - (1 - Math.abs(stepSin)) * 0.025;
    } else if (celebrating) {
      bob = Math.abs(Math.sin(r.phase * 2.5)) * 0.35;
    } else {
      bob = Math.sin(r.phase) * 0.02;   // idle breathing
      sq = 1 + Math.sin(r.phase) * 0.012;
    }
  }
  if (r.landT > 0) { r.landT -= dt; sq *= 1 - r.landT * 0.6; }

  pivot.position.y = lerp(pivot.position.y, pivotY + bob, ducking ? 1 : k * 2);
  pivot.rotation.x = ducking || r.flip || r.crashed ? rotX : lerp(pivot.rotation.x, rotX + leanX, k);
  pivot.rotation.z = r.crashed ? 0 : lerp(pivot.rotation.z, (LANE_X[r.lane] - r.x) * -0.12 + (running ? Math.cos(r.phase) * 0.055 : 0), k);
  pivot.rotation.y = celebrating ? pivot.rotation.y + dt * 6 : lerp(pivot.rotation.y, 0, k);
  pivot.scale.set(sc / Math.sqrt(sq), sc * sq, sc / Math.sqrt(sq));

  // Shadow sits on whatever the runner is standing over (track or train roof).
  shadow.position.set(r.ox + r.x, r.ground + 0.03, 0);
  const s = Math.max(0.35, 1 - air * 0.18);
  shadow.scale.setScalar(s);
  shadow.material.opacity = 0.22 * s;

  m.pack.visible = r.jetT > 0 && !r.crashed;
  shield.visible = r.power.board > 0 && !r.crashed;
  if (shield.visible) {
    shield.material.opacity = 0.14 + Math.sin(performance.now() / 180) * 0.05 + (r.power.board < 2 ? (Math.sin(performance.now() / 60) > 0 ? 0.1 : -0.1) : 0);
    shield.rotation.y += dt;
  }

  // Effects at the feet and jetpack.
  if (running && state === 'playing') {
    r.dustT -= dt;
    if (r.dustT <= 0) { r.dustT = 0.07; fx.dust(r.ox + r.x, r.ground, 0.2, 1, 0.7); }
  }
  if (r.jetT > 0 && !r.crashed) for (const sx of [-0.18, 0.18]) fx.flame(r.ox + r.x + sx, r.y + 0.9, 0.45);
}
