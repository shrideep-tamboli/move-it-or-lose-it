// The blocky runner character: building it from boxes, and animating it every frame.
import * as THREE from 'three';
import { scene } from './scene.js';
import { lambert } from './textures.js';
import { LANE_X } from '../config.js';

export function buildRunnerModel(c) {
  const root = new THREE.Group();     // moves around the world (lane + jump height)
  const pivot = new THREE.Group();    // the body, rotated/squashed when rolling
  pivot.position.y = 0.9;            // hips
  root.add(pivot);

  const skin = lambert(0xf1c27d), hoodie = lambert(c.hoodie), sleeve = lambert(c.sleeve),
        pants = lambert(0x2d3a5c), shoe = lambert(0xffffff), cap = lambert(c.cap), bag = lambert(c.bag);
  const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);

  const torso = box(0.62, 0.62, 0.36, hoodie); torso.position.y = 0.36; pivot.add(torso);
  const pack = box(0.46, 0.44, 0.2, bag); pack.position.set(0, 0.42, 0.27); pivot.add(pack);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 12), skin); head.position.y = 0.88; pivot.add(head);
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 16), cap); capTop.position.y = 1.02; pivot.add(capTop);
  const brim = box(0.36, 0.04, 0.22, cap); brim.position.set(0, 0.98, 0.2); pivot.add(brim);

  // A limb is a group whose origin is the joint (shoulder/hip), so rotating the group swings the limb.
  const limb = (x, y, w, h, mat, footMat) => {
    const joint = new THREE.Group(); joint.position.set(x, y, 0);
    const part = box(w, h, w + 0.02, mat); part.position.y = -h / 2; joint.add(part);
    if (footMat) { const foot = box(w + 0.04, 0.12, w + 0.18, footMat); foot.position.set(0, -h - 0.02, -0.06); joint.add(foot); }
    pivot.add(joint);
    return joint;
  };
  const parts = {
    armL: limb(-0.4, 0.62, 0.16, 0.58, sleeve),
    armR: limb(0.4, 0.62, 0.16, 0.58, sleeve),
    legL: limb(-0.16, 0.04, 0.22, 0.8, pants, shoe),
    legR: limb(0.16, 0.04, 0.22, 0.8, pants, shoe),
  };
  scene.add(root);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02;
  scene.add(shadow);

  return { root, pivot, parts, shadow };
}

// Make the model match the runner's state (r = runner from game/runner.js).
export function animateRunnerModel(r, dt, { state, speed, ducking }) {
  const { root, pivot, parts, shadow } = r.model;
  root.position.set(r.ox + r.x, r.y, 0);

  r.fall = r.crashed ? Math.min(1, r.fall + dt * 3) : 0;
  root.rotation.x = r.fall * 1.25;                                      // tip over backwards on crash
  root.rotation.z = r.crashed ? 0 : (LANE_X[r.lane] - r.x) * -0.08;     // lean into lane changes

  if (ducking && !r.crashed) {          // rolling: curl into a small spinning ball
    r.spin -= dt * 13;
    pivot.position.y = 0.42; pivot.rotation.x = r.spin; pivot.scale.setScalar(0.6);
  } else {
    r.spin = 0;
    pivot.position.y = 0.9; pivot.rotation.x = 0; pivot.scale.setScalar(1);
  }

  const running = state === 'playing' && r.y < 0.01;
  if (running) r.phase += dt * speed * 0.8;
  else if (state === 'ready' || state === 'countdown') r.phase += dt * 3;
  const celebrating = (state === 'crashed' || state === 'over') && !r.crashed;

  if (r.crashed) {
    parts.armL.rotation.x = parts.armR.rotation.x = -2.6;
    parts.legL.rotation.x = parts.legR.rotation.x = 0;
  } else if (celebrating) {
    parts.armL.rotation.x = parts.armR.rotation.x = Math.PI;
    parts.legL.rotation.x = parts.legR.rotation.x = 0;
  } else if (r.y > 0.01) {              // in the air: tuck legs, arms up
    parts.legL.rotation.x = -0.9; parts.legR.rotation.x = 0.3;
    parts.armL.rotation.x = parts.armR.rotation.x = -2.4;
  } else {                              // running (or idling): swing arms and legs
    const swing = running ? Math.sin(r.phase) * 0.9 : Math.sin(r.phase) * 0.08;
    parts.legL.rotation.x = swing; parts.legR.rotation.x = -swing;
    parts.armL.rotation.x = -swing * 0.9; parts.armR.rotation.x = swing * 0.9;
  }

  shadow.position.x = r.ox + r.x;
  shadow.scale.setScalar(1 - Math.min(0.6, r.y * 0.3));
}
