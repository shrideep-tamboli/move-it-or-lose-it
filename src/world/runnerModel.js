// The runner character: one of the 3D models from assets/characters.glb, animated every frame.
// The models are sculpted mid-stride; world/rig.js gives them a skeleton, and here the whole body is
// posed through a run cycle each frame, plus a bounce, lean, flips and tumbles done by rotating groups.
import * as THREE from 'three';
import { findRig, poseRunner, poseRider, strideLift } from './rig.js';
import { scene } from './scene.js';
import { assets, characterClone, kitClone } from './assets.js';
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

  // The hoverboard the runner rides (useBoard in game/runner.js). The kit model is turned so its length runs
  // along the track, scaled to a 1.25 m board with a thin deck, and its underside is set to sit at BOARD_HOVER.
  // While riding, the body is raised so the feet stand on the deck (see animateRunnerModel).
  const board = kitClone('hoverboard');
  const size = assets.kit.hoverboard.userData.size;
  const s = BOARD_LENGTH / size.z;
  board.scale.set(s, Math.min(s, BOARD_DECK / size.y), s);
  const deck = new THREE.Group();
  deck.add(board);
  deck.updateMatrixWorld(true);
  board.position.y = -new THREE.Box3().setFromObject(deck).min.y;   // base on y = 0 in the deck
  deck.position.y = BOARD_HOVER;
  deck.visible = false;
  root.add(deck);

  // Jetpack strapped to the back while that power-up runs.
  const pack = kitClone('jetpack', { height: 0.75 });
  pack.position.set(0, 0.1, 0.32);
  pack.visible = false;
  pivot.add(pack);

  const model = { root, turn, pivot, mirror, shadow, board: deck, pack, body: null, name: null };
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
const BOARD_LENGTH = 1.25, BOARD_HOVER = 0.28, BOARD_DECK = 0.22;
const BOARD_TOP = BOARD_HOVER + BOARD_DECK;   // height of the deck, where the feet stand
const SMASH_TIME = 0.22;                      // how long the board takes to implode after a hit

// Make the model match the runner's state (r = runner from game/runner.js).
export function animateRunnerModel(r, dt, { state, speed, ducking }) {
  const m = r.model;
  const { root, turn, pivot, mirror, shadow, board } = m;
  const k = Math.min(1, dt * 10);
  const grounded = r.y <= r.ground + 0.01;
  const air = r.y - r.ground;
  root.position.set(r.ox + r.x, r.y, 0);

  // Turn to face the camera when not racing (menus, game over), and back for the run.
  const facing = ['menu', 'ready', 'over'].includes(state) && !r.crashed ? Math.PI * (state === 'menu' ? 0.94 : 1) : 0;
  turn.rotation.y = lerp(turn.rotation.y, facing, Math.min(1, dt * 5));

  r.fall = r.crashed ? Math.min(1, r.fall + dt * 2.6) : 0;
  const celebrating = (state === 'crashed' || state === 'over') && !r.crashed;
  // On a hoverboard the runner stands on the deck and the board does the moving: no stride, no arm pumping.
  const riding = r.power.board > 0 && !ducking && !r.crashed;
  m.rideAmt = lerp(m.rideAmt || 0, riding ? 1 : 0, Math.min(1, dt * 10));
  const running = state === 'playing' && grounded && !r.crashed && !riding;

  // One turn of the phase is a full stride (two steps). The cadence rises with speed, from about 4 steps a
  // second at the start to 5 at top speed, so the feet keep up with the ground instead of gliding over it.
  if (running) r.phase += dt * Math.PI * (3.2 + speed * 0.07);
  else r.phase += dt * 2.2;
  const stepSin = Math.sin(r.phase);

  // Legs: blend into the running stride on the ground, back to the sculpted leap pose in the air or a roll.
  const strideOn = running && !ducking;
  m.legAmt = lerp(m.legAmt || 0, strideOn ? 1 : 0, Math.min(1, dt * 10));
  if (m.legs) {
    poseRunner(m.legs, r.phase, m.legAmt);
    poseRider(m.legs, performance.now() / 1000, m.rideAmt);
  }

  let bob = 0, leanX = 0, rotX = 0, sq = 1, pivotY = 0.9, sc = 1;
  if (r.crashed) {
    rotX = r.fall * 1.45;            // tip over backwards
    bob = Math.sin(r.fall * Math.PI) * 0.3;
  } else if (ducking) {              // rolling: curl into a spinning ball
    r.spin -= dt * 14;
    rotX = r.spin; pivotY = 0.45; sc = 0.62;
  } else if (!grounded) {
    r.spin = 0;
    if (r.flip && !riding) {         // big jumps (super sneakers, ramp launches) get a front flip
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
      // Highest in the brief flight between steps, lowest as the planted leg takes the weight.
      const flight = 0.5 * (1 + Math.cos(4 * Math.PI * (r.phase / (Math.PI * 2) - 0.46)));
      bob = m.legs ? (strideLift(m.legs, r.phase) + 0.05 * flight * flight) * m.legAmt + 0.02 : 0.055 + Math.max(0, stepSin) * 0.105;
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

  // Riding: sink into the bent-knee stance (feet on the deck), rise and fall with the hovering board,
  // lean slightly forward, sway a little for balance, and bank with the board into lane changes.
  const hover = Math.sin(performance.now() / 220) * 0.02;
  const bank = Math.max(-0.3, Math.min(0.3, (LANE_X[r.lane] - r.x) * -0.2));
  if (m.rideAmt > 0.001) {
    const a = m.rideAmt, sway = Math.sin(performance.now() / 520) * 0.03;
    bob += ((m.legs ? m.legs.data.ride?.lift || 0 : 0) + hover - bob) * a;
    rotX += ((grounded ? -0.06 : -0.02) - rotX) * a;
    leanX *= 1 - a;
    sq += (1 - sq) * a;
    m.rideSway = (bank + sway) * a;
  } else m.rideSway = 0;

  // The stride bounce is applied as is: easing it would make the body lag behind the feet (floating, sinking).
  // Only the big changes (jump, roll, landing) are eased.
  m.pivotBase = ducking ? pivotY : lerp(m.pivotBase ?? pivotY, pivotY, k * 2);
  // Riding a hoverboard lifts the body onto the deck (not while rolling or crashed).
  m.boardLift = lerp(m.boardLift ?? 0, riding ? BOARD_TOP : 0, Math.min(1, dt * 12));
  pivot.position.y = m.pivotBase + bob + m.boardLift;
  pivot.rotation.x = ducking || r.flip || r.crashed ? rotX : lerp(pivot.rotation.x, rotX + leanX, k);
  const runTilt = (LANE_X[r.lane] - r.x) * -0.12 + (running ? Math.cos(r.phase) * 0.055 : 0);
  pivot.rotation.z = r.crashed ? 0 : lerp(pivot.rotation.z, runTilt * (1 - m.rideAmt) + m.rideSway, k);
  pivot.rotation.y = celebrating ? pivot.rotation.y + dt * 6 : lerp(pivot.rotation.y, 0, k);
  pivot.scale.set(sc / Math.sqrt(sq), sc * sq, sc / Math.sqrt(sq));

  // Shadow sits on whatever the runner is standing over (track or train roof).
  shadow.position.set(r.ox + r.x, r.ground + 0.03, 0);
  const s = Math.max(0.35, 1 - air * 0.18);
  shadow.scale.setScalar(s);
  shadow.material.opacity = 0.22 * s;

  m.pack.visible = r.jetT > 0 && !r.crashed;
  // The board hovers with a slight bob, and flickers in the last two seconds to warn that it is running out.
  // When it takes a hit it implodes (spins and shrinks to nothing in a blink) while its pieces fly off
  // (fx.boardSmash, called from absorbHit in game/collisions.js).
  board.position.y = BOARD_HOVER + hover;
  if (r.smashT > 0) {
    r.smashT = Math.max(0, r.smashT - dt);
    const t = r.smashT / SMASH_TIME;
    board.visible = true;
    board.scale.set(t * (1 + (1 - t) * 0.6), t * t, t);
    board.rotation.y += dt * 30;
  } else {
    board.visible = riding && (r.power.board >= 2 || Math.sin(performance.now() / 60) > 0);
    board.scale.setScalar(1);
    board.rotation.y = 0;
    board.rotation.z = lerp(board.rotation.z, riding ? bank : 0, k);               // bank into lane changes
    board.rotation.x = lerp(board.rotation.x, riding && !grounded ? 0.12 : 0, k);   // nose up in the air
  }

  // After the board breaks (or the jetpack ends) the runner flickers while it can't be hit.
  if (m.body) m.body.visible = !(r.invuln > 0 && state === 'playing' && !r.crashed) || Math.sin(performance.now() / 45) > 0;

  // Effects at the feet and jetpack.
  if (running && state === 'playing') {
    r.dustT -= dt;
    if (r.dustT <= 0) { r.dustT = 0.07; fx.dust(r.ox + r.x, r.ground, 0.2, 1, 0.7); }
  }
  if (r.jetT > 0 && !r.crashed) for (const sx of [-0.18, 0.18]) fx.flame(r.ox + r.x + sx, r.y + 0.9, 0.45);
}
