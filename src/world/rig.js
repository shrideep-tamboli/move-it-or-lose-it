// A running skeleton for the runner models.
//
// The characters are single sculpted poses caught mid-stride, with no skeleton: each pair of trousers is
// one piece covering both legs, and the arms are part of the jacket. To make them run we fit a small
// skeleton to the geometry:
//   legs  hip, knee and ankle bones for the forward leg and the trailing leg
//   body  a spine bone at the waist (lean and shoulder twist)
//   arms  shoulder and elbow bones for each arm
// Every vertex follows the nearest bone(s). The run cycle swings the legs between the sculpt's "front"
// and "back" poses, pumps the bent arms opposite to the legs, twists the shoulders against the hips
// and keeps the feet on the ground.
import * as THREE from 'three';

const HIP_Y = 0.8;          // hip pivot height on a 1.78 m runner
const SAMPLES = 48;         // ground-contact table resolution over one stride
const STANCE = 0.42;        // share of a leg's cycle spent on the ground; the rest is swing, so both feet are
                            // briefly in the air twice per stride (that is what makes it look like running)
const RIDE_SPREAD = 0.22;   // hoverboard stance: each ankle this far ahead of / behind the hips (m)
const RIDE_REACH = 0.92;    // hoverboard stance: hip-to-ankle distance as a share of the leg's length (knees bent)

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mean = (pts) => pts.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(Math.max(1, pts.length));
// Angle in the side view: 0 = pointing straight down, positive = towards the back (+z).
const angle = (to, from) => Math.atan2(to.z - from.z, from.y - to.y);
const segT = (p, a, b) => { const ab = b.clone().sub(a); return Math.min(1, Math.max(0, p.clone().sub(a).dot(ab) / ab.lengthSq())); };
const segDist = (p, a, b) => p.distanceTo(a.clone().lerp(b, segT(p, a, b)));

// Bone indices in the skeleton.
const ROOT = 0, LEG_F = 1, LEG_B = 4, SPINE = 7, ARM_L = 8, ARM_R = 10;

// holder: a prepared character (facing -z, feet on y = 0, at the origin). Converts its meshes into
// SkinnedMeshes in place. Returns false if the model can't be rigged (it then keeps its sculpted pose).
export function rigRunner(holder) {
  holder.updateMatrixWorld(true);
  const meshes = [];
  holder.traverse((o) => { if (o.isMesh) meshes.push(o); });

  // All vertices in holder space.
  const all = [];
  for (const o of meshes) {
    const pos = o.geometry.attributes.position, v = new THREE.Vector3();
    const skin = !!(o.userData.skin || o.material.name?.startsWith('skin_'));
    for (let i = 0; i < pos.count; i++) all.push({ o, i, skin, p: v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).clone() });
  }

  // ---------- legs ----------
  const legPts = all.filter(a => !a.skin && a.p.y < HIP_Y && Math.abs(a.p.x) < 0.3).map(a => a.p);
  const waist = legPts.filter(p => p.y > HIP_Y - 0.08);
  if (legPts.length < 200 || !waist.length) return false;
  const hipZ = mean(waist).z, hip0 = new THREE.Vector3(0, HIP_Y, hipZ);
  // Rough fit: the lowest points are the planted front foot, the furthest-back points the trailing foot.
  const frontSole = mean(legPts.slice().sort((a, b) => a.y - b.y).slice(0, 60));
  const backTip = mean(legPts.filter(p => p.y > 0.15).sort((a, b) => b.z - a.z).slice(0, 60));
  const split = (angle(frontSole, hip0) + angle(backTip, hip0)) / 2;
  const isFront = (p) => angle(p, hip0) < split;
  const kneeR = 0.47 * frontSole.distanceTo(hip0);
  const ring = legPts.filter(p => Math.abs(p.distanceTo(hip0) - kneeR) < 0.04);
  const legs = [
    { knee: mean(ring.filter(isFront)), tip: frontSole },
    { knee: mean(ring.filter(p => !isFront(p))), tip: backTip },
  ];
  for (const L of legs) {
    L.hip = new THREE.Vector3(L.knee.x, HIP_Y, hipZ);
    L.ankle = L.knee.clone().lerp(L.tip, 0.75);
  }
  // Each leg is three segments: thigh, shin, foot. A vertex belongs to its nearest segment.
  const segsOf = (L) => [[L.hip, L.knee], [L.knee, L.ankle], [L.ankle, L.tip]];
  const nearestLeg = (p) => {
    const d = legs.flatMap(L => segsOf(L).map(([a, b]) => segDist(p, a, b)));
    const lo = Math.min(...d), w = d.map(x => Math.exp(-(x - lo) / 0.012));
    const sum = w.reduce((s, x) => s + x, 0);
    return w.map(x => x / sum);   // [thighF, shinF, footF, thighB, shinB, footB]
  };
  for (const [k, L] of legs.entries()) {
    const foot = legPts.filter(p => nearestLeg(p)[k * 3 + 2] > 0.6);
    L.footDir = foot.length ? angle(mean(foot), L.ankle) : angle(L.tip, L.ankle);
  }

  // ---------- arms ----------
  // Shoulders sit just below the head; hands are the low skin parts on each side.
  const skinParts = meshes.map(o => ({ o, pts: all.filter(a => a.o === o && a.skin).map(a => a.p) })).filter(s => s.pts.length);
  const head = skinParts.slice().sort((a, b) => mean(b.pts).y - mean(a.pts).y)[0];
  const shoulderY = head ? Math.min(...head.pts.map(p => p.y)) + 0.05 : 1.17;
  const chest = all.filter(a => !a.skin && Math.abs(a.p.y - shoulderY) < 0.05).map(a => a.p);
  const shoulderSpan = chest.length ? Math.max(...chest.map(p => Math.abs(p.x))) : 0.38;
  const chestZ = chest.length ? mean(chest.filter(p => Math.abs(p.x) < 0.15)).z : hipZ;
  const arms = [-1, 1].map(side => {
    const shoulder = new THREE.Vector3(side * 0.62 * shoulderSpan, shoulderY, chestZ);
    // hand = lowest skin part on this side that is below the shoulders (not the head or a bare midriff)
    const hands = skinParts.filter(s => s !== head).map(s => ({ s, c: mean(s.pts) }))
      .filter(h => h.c.x * side > 0.12 && h.c.y < shoulderY - 0.1).sort((a, b) => a.c.y - b.c.y);
    const hand = hands.length ? hands[0].c : new THREE.Vector3(side * 0.3, HIP_Y + 0.08, chestZ - 0.08);
    const elbow = shoulder.clone().lerp(hand, 0.5);
    elbow.z += 0.03;
    return { side, shoulder, elbow, hand, parts: new Set(hands.map(h => h.s.o)) };
  });
  const torsoX = 0.78 * Math.abs(arms[1].shoulder.x);
  // How much a vertex belongs to an arm: outside the torso, below the shoulder, near the arm line.
  const armShare = (a) => {
    const p = a.p, A = arms[p.x < 0 ? 0 : 1];
    if (A.parts.has(a.o)) return { A, w: 1 };
    if (a.skin && !A.parts.has(a.o)) return { A, w: 0 };
    const near = segDist(p, A.shoulder, A.hand) < 0.17 ? 1 : 0;
    const out = smooth(torsoX - 0.025, torsoX + 0.035, Math.abs(p.x));
    const below = smooth(shoulderY + 0.07, shoulderY - 0.02, p.y);
    return { A, w: near * out * below };
  };

  // ---------- skeleton ----------
  const root = new THREE.Bone(); root.name = 'rigRoot';
  const bone = (name, parent, at, parentAt) => {
    const b = new THREE.Bone(); b.name = name; b.position.copy(at).sub(parentAt); parent.add(b); return b;
  };
  const zero = new THREE.Vector3(), chain = [root];
  for (const [k, L] of legs.entries()) {
    const tag = k ? 'Back' : 'Front';
    L.bHip = bone('hip' + tag, root, L.hip, zero);
    L.bKnee = bone('knee' + tag, L.bHip, L.knee, L.hip);
    L.bAnkle = bone('ankle' + tag, L.bKnee, L.ankle, L.knee);
    chain.push(L.bHip, L.bKnee, L.bAnkle);
  }
  const spineAt = new THREE.Vector3(0, HIP_Y + 0.05, hipZ);
  const spine = bone('spine', root, spineAt, zero);
  chain.push(spine);
  for (const A of arms) {
    const tag = A.side < 0 ? 'L' : 'R';
    A.bShoulder = bone('shoulder' + tag, spine, A.shoulder, spineAt);
    A.bElbow = bone('elbow' + tag, A.bShoulder, A.elbow, A.shoulder);
    chain.push(A.bShoulder, A.bElbow);
  }
  holder.add(root);
  holder.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(chain);

  // ---------- weights ----------
  const feet = [];
  for (const o of meshes) {
    const mine = all.filter(a => a.o === o);
    const idx = new Uint16Array(mine.length * 4), wts = new Float32Array(mine.length * 4);
    for (const a of mine) {
      const p = a.p, w = new Array(chain.length).fill(0);
      const { A, w: arm } = armShare(a);
      const legRaw = a.skin ? 0 : smooth(HIP_Y + 0.04, HIP_Y - 0.1, p.y) * (1 - smooth(0.24, 0.32, Math.abs(p.x)));
      const leg = legRaw * (1 - arm);
      if (leg > 0) nearestLeg(p).forEach((s, k) => { w[LEG_F + k] = s * leg; });
      if (arm > 0) {
        const fore = smooth(0.4, 0.6, segT(p, A.shoulder, A.hand));
        const base = A.side < 0 ? ARM_L : ARM_R;
        w[base] = arm * (1 - fore); w[base + 1] = arm * fore;
      }
      const rest = 1 - leg - arm, up = smooth(HIP_Y - 0.03, HIP_Y + 0.12, p.y);
      w[SPINE] += rest * up; w[ROOT] += rest * (1 - up);
      const top = w.map((x, k) => k).sort((x, y) => w[y] - w[x]).slice(0, 4);
      const sum = top.reduce((s, k) => s + w[k], 0) || 1;
      top.forEach((k, j) => { idx[a.i * 4 + j] = k; wts[a.i * 4 + j] = w[k] / sum; });
      if (leg > 0.9 && (w[LEG_F + 2] + w[LEG_B + 2] > 0.5 * leg) && a.i % 2 === 0) {
        feet.push({ p, leg: w[LEG_F] + w[LEG_F + 1] + w[LEG_F + 2] >= w[LEG_B] + w[LEG_B + 1] + w[LEG_B + 2] ? 0 : 1, w: top.map(k => [k, w[k] / sum]) });
      }
    }
    o.geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
    o.geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wts, 4));
    const sk = new THREE.SkinnedMesh(o.geometry, o.material);
    sk.name = o.name; sk.castShadow = o.castShadow; sk.receiveShadow = o.receiveShadow; sk.renderOrder = o.renderOrder;
    sk.position.copy(o.position); sk.quaternion.copy(o.quaternion); sk.scale.copy(o.scale);
    sk.frustumCulled = false;
    sk.userData = o.userData;
    for (const child of [...o.children]) sk.add(child);
    o.parent.add(sk); o.parent.remove(o);
    sk.updateMatrixWorld(true);
    sk.bind(skeleton, sk.matrixWorld);
  }

  const [F, B] = legs;
  const thigh = (L) => angle(L.knee, L.hip), bend = (L) => angle(L.ankle, L.knee) - thigh(L);
  const data = holder.userData.rig = {
    S: thigh(B) - thigh(F),           // thigh swing between the two sculpted legs
    K: bend(B) - bend(F),             // knee difference
    // foot tilt difference (flat front foot vs pushing-off back foot), kept to a believable range
    D: Math.min(1.9, Math.max(0.7, B.footDir - F.footDir)),
    E: 1.15,                          // extra knee bend while the foot swings forward (radians)
    // Which arm swings with which leg: the arm on the other side of the body from the forward leg.
    frontSide: Math.sign(F.knee.x) || 1,
    legY: [0, 0],                     // per-leg hip height correction (set below)
    lift: [],
  };

  // Ground-contact table: how far the body must rise at each point of the stride so the lowest foot
  // touches the ground. Small dips are allowed (both feet off the ground is part of running).
  const inv = skeleton.boneInverses, m = new THREE.Matrix4(), v = new THREE.Vector3(), out = new THREE.Vector3();
  const rig = findRig(holder);
  // Lowest point of each foot at every sample of the stride: [front leg, back leg].
  const lowestFeet = () => {
    root.updateMatrixWorld(true);
    const low = [Infinity, Infinity];
    for (const f of feet) {
      out.set(0, 0, 0);
      for (const [k, w] of f.w) if (w) out.addScaledVector(v.copy(f.p).applyMatrix4(m.multiplyMatrices(chain[k].matrixWorld, inv[k])), w);
      low[f.leg] = Math.min(low[f.leg], out.y);
    }
    return low;
  };
  const lows = () => Array.from({ length: SAMPLES }, (_, s) => {
    poseRunner(rig, s / SAMPLES * Math.PI * 2, 1);
    return lowestFeet();
  });
  // The two sculpted legs are not the same length, so with the same swing one foot would reach the ground and
  // the other would hover above it (the runner looked like it was hopping on one leg). Find how high each
  // foot gets while it should be planted, then lower the higher leg's hip so both feet land at the same height.
  const planted = [Infinity, Infinity];
  lows().forEach((low, s) => {
    for (const leg of [0, 1]) {
      const u = (s / SAMPLES + (leg ? 0.5 : 0)) % 1;       // where this leg is in its own cycle
      if (u < STANCE && Number.isFinite(low[leg])) planted[leg] = Math.min(planted[leg], low[leg]);
    }
  });
  const target = Math.min(...planted);
  if (Number.isFinite(target)) data.legY = planted.map(p => Math.max(-0.12, Math.min(0, target - p)));
  // Ground-contact table: with the legs levelled, how far the body must rise at each point of the stride.
  for (const low of lows()) data.lift.push(Math.max(-0.04, -Math.min(...low)) || 0);

  // Hoverboard stance: both feet flat on the deck, the front foot ahead of the hips and the back foot behind,
  // knees bent. Each leg is solved with two-bone IK from its own thigh and shin lengths, so both ankles
  // land at the same height even though the sculpted legs differ.
  const yz = (a, b) => Math.hypot(a.y - b.y, a.z - b.z);
  const sizes = legs.map(L => [yz(L.hip, L.knee), yz(L.knee, L.ankle)]);
  const reach = RIDE_REACH * Math.min(...sizes.map(([a, b]) => a + b));
  const drop = Math.sqrt(Math.max(0.05, reach * reach - RIDE_SPREAD * RIDE_SPREAD));   // hip height above the ankles
  const acos = (x) => Math.acos(Math.max(-1, Math.min(1, x)));
  data.ride = { legs: legs.map((L, k) => {
    const [a, b] = sizes[k], dz = (k ? 1 : -1) * RIDE_SPREAD, r = Math.hypot(dz, drop);
    const toAnkle = Math.atan2(dz, drop);                              // side-view angle of the hip→ankle line
    const thighT = toAnkle - acos((a * a + r * r - b * b) / (2 * a * r));   // knee points forward
    const bendT = Math.PI - acos((a * a + b * b - r * r) / (2 * a * b));
    const dHip = thighT - thigh(L), dKnee = bendT - bend(L), dFoot = F.footDir - L.footDir;   // feet flat, like the planted foot
    return { hip: -dHip, knee: -dKnee, ankle: -(dFoot - dHip - dKnee) };
  }), lift: 0 };
  // How far the body must move so the lowest sole in this stance touches the ground (measured, not guessed).
  poseRunner(rig, 0, 0);
  poseRider(rig, 0, 1, true);
  const rideLow = Math.min(...lowestFeet());
  data.ride.lift = Number.isFinite(rideLow) ? -rideLow : 0;
  poseRunner(rig, 0, 0);
  root.updateMatrixWorld(true);
  return true;
}

// Find the bones in a (cloned) character. Returns null for a model without a rig.
export function findRig(body) {
  const data = body.userData.rig;
  if (!data) return null;
  const get = (n) => body.getObjectByName(n);
  return {
    front: ['hipFront', 'kneeFront', 'ankleFront'].map(get), back: ['hipBack', 'kneeBack', 'ankleBack'].map(get),
    spine: get('spine'), armL: [get('shoulderL'), get('elbowL')], armR: [get('shoulderR'), get('elbowR')], data,
  };
}

// phase: stride angle (one full turn = two steps). amount: 0 = the sculpted pose, 1 = full running stride.
// Angles are worked out as "how far back" (positive = towards +z); bone rotation.x is the negative.
export function poseRunner(rig, phase, amount) {
  const { S, K, D, E, frontSide, legY } = rig.data;
  for (const [[hip, knee, ankle], offset, sculpt, leg] of [[rig.front, 0, 0, 0], [rig.back, Math.PI, 1, 1]]) {
    hip.position.y = HIP_Y + (legY?.[leg] || 0) * amount;   // levels the two legs (see rigRunner)
    // u = where this leg is in its cycle: 0 = foot lands out in front, STANCE = toe-off, 1 = lands again.
    const u = (((phase + offset) / (Math.PI * 2)) % 1 + 1) % 1;
    let w, swing, tilt;                                   // w: 0 = foot forward, 1 = foot back
    if (u < STANCE) {
      // Stance: the foot is planted and the body travels over it, so it moves back at an even pace
      // (matching the scrolling ground), with the knee soaking up the landing in the first part.
      const x = u / STANCE;
      w = x;
      swing = E * 0.22 * Math.sin(Math.PI * Math.min(1, x * 1.6));
      tilt = smooth(0.7, 1, x);                           // flat foot, then up on the toes to push off
    } else {
      // Swing: the leg whips forward with the heel kicked up, then reaches out to land.
      const x = (u - STANCE) / (1 - STANCE);
      w = 1 - smooth(0, 1, Math.pow(x, 0.85));
      swing = E * Math.sin(Math.PI * Math.pow(x, 0.7));   // knee flexes early, straightens before landing
      tilt = w;
    }
    const dHip = S * (w - sculpt), dKnee = K * (w - sculpt) + swing;
    const dFoot = D * (tilt - sculpt);
    hip.rotation.x = -dHip * amount;
    knee.rotation.x = -dKnee * amount;
    ankle.rotation.x = -(dFoot - dHip - dKnee) * amount;
  }

  // Upper body. c = +1 when the front-side leg is forward.
  const c = Math.cos(phase);
  if (rig.spine) {
    // Lean into the run, dip slightly at each footfall, and turn the shoulders against the hips:
    // when the right leg swings forward the right shoulder goes back.
    rig.spine.rotation.x = (-0.12 - 0.03 * Math.abs(Math.sin(phase))) * amount;
    rig.spine.rotation.y = 0.2 * c * frontSide * amount;
  }
  for (const [arm, side] of [[rig.armL, -1], [rig.armR, 1]]) {
    const [shoulder, elbow] = arm;
    if (!shoulder) continue;
    // The arm on the same side as the forward leg swings back, the other one forward.
    const forward = -c * (side === frontSide ? 1 : -1);
    // pump from the shoulder: a little less forward than back, so the fists stay below the chin
    shoulder.rotation.x = (forward > 0 ? 0.42 * forward : 0.7 * forward) * amount;
    shoulder.rotation.z = side * 0.1 * amount;                        // elbows slightly out from the body
    // Elbows stay bent about 90°; the forearm closes a little more as the hand comes forward.
    elbow.rotation.x = (0.85 + 0.3 * Math.max(0, forward) - 0.1 * Math.max(0, -forward)) * amount;
  }
}

// Body rise needed at this point of the stride to keep the lowest foot on the ground.
export function strideLift(rig, phase) {
  const t = rig.data.lift, n = t.length;
  if (!n) return 0;
  const x = ((phase / (Math.PI * 2)) % 1 + 1) % 1 * n, i = Math.floor(x), f = x - i;
  return t[i] * (1 - f) + t[(i + 1) % n] * f;
}

// Hoverboard stance, blended over whatever pose the bones already have (amount 0..1). t: seconds, for a
// gentle balancing sway. still: no sway (used when measuring the stance).
export function poseRider(rig, t, amount, still = false) {
  const ride = rig.data.ride;
  if (!ride || amount <= 0) return;
  const mix = (o, key, target) => { o[key] += (target - o[key]) * amount; };
  for (const [[hip, knee, ankle], L] of [[rig.front, ride.legs[0]], [rig.back, ride.legs[1]]]) {
    mix(hip.position, 'y', HIP_Y);
    mix(hip.rotation, 'x', L.hip);
    mix(knee.rotation, 'x', L.knee);
    mix(ankle.rotation, 'x', L.ankle);
  }
  const sway = still ? 0 : Math.sin(t * 1.9), fs = rig.data.frontSide;
  if (rig.spine) {
    mix(rig.spine.rotation, 'x', -0.2);                              // chest a little forward, over the board
    mix(rig.spine.rotation, 'y', 0.3 * fs + 0.06 * sway);            // shoulders turned into a riding stance
  }
  for (const [arm, side] of [[rig.armL, -1], [rig.armR, 1]]) {
    const [shoulder, elbow] = arm;
    if (!shoulder) continue;
    const wobble = still ? 0 : 0.09 * Math.sin(t * 2.6 + side * 1.3);
    mix(shoulder.rotation, 'x', 0.1);
    mix(shoulder.rotation, 'z', side * (0.95 + wobble));             // arms out to the sides for balance
    mix(elbow.rotation, 'x', 0.45);                                  // relaxed bend at the elbows
  }
}
