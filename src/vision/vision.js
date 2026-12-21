// The body-tracking pipeline, run once per frame:
//   webcam frame → pose model → assign people to players → smooth → calibrate OR read gestures → draw overlay
import { PLAYER_COUNT, WEBCAM_SIZE, NAMES } from '../config.js';
import { game } from '../game/state.js';
import { runners } from '../game/runner.js';
import { resetRun, startRun, togglePause } from '../game/game.js';
import { startWebcam } from './webcam.js';
import { loadPoseModel, detectPoses, poseTiming } from './poseModel.js';
import { people, camInfo, assignPeople, updatePeople, detections, lockOnto, rememberLook, pick } from './tracking.js';
import { grabFrame } from './appearance.js';
import { resetCalibration, calibrationStep, tryFinishCalibration } from './calibration.js';
import { readGestures, handsRaised, pauseGesture } from './gestures.js';
import { drawOverlay } from '../ui/overlay.js';
import { updateChips } from '../ui/hud.js';
import { setBar, toast } from '../ui/dom.js';
import * as screens from '../ui/screens.js';
import { sfx } from '../audio.js';
import { $ } from '../utils.js';

const video = $('video');
let ready = false;

export const visionReady = () => ready;

// Pressing Camera again (after going back to the menu, or a double-click) must not start a second
// webcam stream or a second pose model: reuse what is already running.
let starting = false;
export async function startCamera() {
  if (starting) return;                     // already starting up: ignore extra clicks
  game.mode = 'camera';
  if (ready && video.srcObject?.active) { beginCalibration(); return; }
  starting = true;
  try { await openCamera(); } finally { starting = false; }
}

async function openCamera() {
  game.state = 'loading';
  screens.loading('Starting camera…', 'Allow camera access when your browser asks.', 15);
  try {
    if (!video.srcObject?.active) camInfo.aspect = await startWebcam(video, WEBCAM_SIZE);
    $('camwrap').style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
    document.body.classList.add('camera-on');
  } catch (err) {
    screens.menu(`Camera unavailable: ${String(err.message || err)}. You can still play with the keyboard.`);
    return;
  }
  let pct = 40;
  const step = (text) => {
    pct = Math.min(90, pct + 15);
    screens.loading('Loading pose model…', `${text} First load downloads ~15 MB; after that it's cached.`, pct);
  };
  try {
    await loadPoseModel(PLAYER_COUNT + 2, step);   // extra people are detected so they can be ignored
  } catch (err) {
    screens.menu(`Could not load the pose model (${String(err.message || err)}). Check your internet connection, or play with the keyboard.`);
    return;
  }
  ready = true;
  beginCalibration();
}

export function beginCalibration() {
  if (!ready) return;
  game.state = 'calibrating';
  resetCalibration();
  screens.calibration();
}

export function processVision(now) {
  if (!ready || game.mode !== 'camera') return;
  const found = detectPoses(video, now);
  updateReadout(now, !!found);
  if (!found) return;                       // no new video frame yet

  grabFrame(video);                         // small copy of the frame for the clothing-colour check
  updatePeople(assignPeople(found, now), now);

  for (const p of people) {
    if (game.state === 'calibrating') calibrationStep(p);
    else if (p.base && p.present) readGestures(p, runners[p.i], now);
    else if (p.base && !p.present) {
      // A player may leave the camera mid-squat. Clear both tracking and runner flags
      // so the character cannot stay permanently tucked when they return.
      p.duck = false;
      runners[p.i].poseDuck = false;
    }
  }
  if (game.state === 'calibrating') {
    const info = tryFinishCalibration();
    if (info) {
      people.forEach(rememberLook);          // lock in each player's clothing colours
      game.state = 'ready';
      resetRun();
      sfx.go();
      screens.ready(info);
    }
  }
  checkHandsUp(now);
  checkPauseGesture(now);
  drawOverlay();
  updateChips(now);
}

// Frame-rate readout in the corner of the camera preview: how many new camera frames arrive per
// second, how long the pose model takes on each, and how fast the game itself is drawing.
// A low camera rate (often caused by dim light) is the usual reason moves feel late.
const readout = document.createElement('div');
readout.className = 'fps';
$('camwrap').append(readout);
const meter = { since: 0, cam: 0, game: 0, pose: 0 };
function updateReadout(now, newFrame) {
  meter.game++;
  if (newFrame) { meter.cam++; meter.pose += poseTiming.ms; }
  if (!meter.since) { meter.since = now; return; }
  const span = now - meter.since;
  if (span < 500) return;
  const cam = Math.round(meter.cam * 1000 / span), fps = Math.round(meter.game * 1000 / span);
  const pose = meter.cam ? Math.round(meter.pose / meter.cam) : 0;
  readout.textContent = `Camera ${cam} fps · Pose ${pose} ms · Game ${fps} fps`;
  readout.dataset.level = cam >= 24 ? 'good' : cam >= 15 ? 'ok' : 'low';
  const asked = video.srcObject?.getVideoTracks?.()[0]?.getSettings?.().frameRate;
  readout.title = (asked ? `The webcam reports ${Math.round(asked)} fps. ` : '') +
    (cam < 24 ? 'Low camera frame rate: add light to the room, or pick Low graphics.' : 'Camera frame rate is fine.');
  Object.assign(meter, { since: now, cam: 0, game: 0, pose: 0 });
}

// Click a person in the camera preview to lock on to them (then they recalibrate).
// 1 player: always the player. 2 players: the first click picks P1, the next one P2, then P1 again…
// The preview shows who the next click will pick.
$('camwrap').title = PLAYER_COUNT === 2 ? 'Click P1, then P2, to lock on to them' : 'Click a person to lock on to them';
$('camwrap').addEventListener('click', (e) => {
  if (!ready || game.mode !== 'camera') return;
  const box = e.currentTarget.getBoundingClientRect();
  const x = 1 - (e.clientX - box.left) / box.width;   // the preview is mirrored
  const y = (e.clientY - box.top) / box.height;
  lockAt(x, y);
});
// Lock the next player on to the person at (x, y) in normalised, un-mirrored image coordinates.
export function lockAt(x, y) {
  const hit = personAt(x, y);
  if (!hit) { toast('No one there · click on a person in the camera view'); return -1; }
  const i = people.length === 1 ? 0 : pick.next;
  lockOnto(hit, i, performance.now());
  pick.next = people.length === 2 ? 1 - i : 0;
  if (ready) beginCalibration();
  toast(people.length === 2
    ? (i === 0 ? 'P1 locked · now click P2' : 'P2 locked · both players stand still')
    : 'Locked on · stand still for a moment', 2500);
  return i;
}

// The detected person under a point (normalised, un-mirrored image coordinates), or the nearest one.
function personAt(x, y) {
  let best = null, bestD = Infinity;
  for (const d of detections) {
    const pts = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26].map(k => d.lm[k]).filter(v => v && (v.visibility ?? 1) > 0.3);
    const xs = pts.map(v => v.x), ys = pts.map(v => v.y);
    const inside = x > Math.min(...xs) - 0.04 && x < Math.max(...xs) + 0.04 && y > Math.min(...ys) - 0.08 && y < Math.max(...ys) + 0.04;
    const cx = (d.lm[11].x + d.lm[12].x) / 2, cy = (d.lm[11].y + d.lm[12].y) / 2;
    const dist = Math.hypot(x - cx, y - cy) - (inside ? 1 : 0);
    if (dist < bestD && (inside || dist < 0.12)) { best = d; bestD = dist; }
  }
  return best;
}

// Pause / resume with the T gesture. After every change the arms must drop out of the T for a moment
// (so one long T doesn't pause and then immediately resume), then the T is held for HOLD ms.
// Brief tracking dropouts during the hold are forgiven. A bar on screen fills while you hold.
const HOLD = 800, GRACE = 300, RELEASE = 300;
const holdBar = document.createElement('div');
holdBar.id = 'holdbar';
holdBar.innerHTML = '<span></span><div><i></i></div>';
document.body.append(holdBar);
let lastPauseState;
export function checkPauseGesture(now) {
  const canToggle = game.mode === 'camera' && (game.state === 'playing' || game.state === 'paused');
  const changed = lastPauseState !== game.state;
  lastPauseState = game.state;
  let progress = 0;
  for (const p of people) {
    if (changed || !canToggle) {
      p.pauseArmed = false;
      p.pauseSince = p.releaseSince = p.tSeenAt = 0;
    }
    if (!canToggle || !p.base) continue;
    const t = p.present && p.lm ? pauseGesture(p.lm) : null;
    if (t === null) {                                      // person or shoulders not seen this frame
      if (p.pauseSince && now - p.tSeenAt < GRACE) progress = Math.max(progress, (now - p.pauseSince) / HOLD);
      else p.pauseSince = 0;
      continue;
    }
    if (t) {
      p.tSeenAt = now;
      p.releaseSince = 0;
      if (!p.pauseArmed) continue;
      p.pauseSince ||= now;
      progress = Math.max(progress, (now - p.pauseSince) / HOLD);
      if (now - p.pauseSince >= HOLD) {
        const wasPlaying = game.state === 'playing';
        togglePause();
        people.forEach(q => { q.pauseArmed = false; q.pauseSince = 0; });
        showHold(0);
        toast(wasPlaying ? 'Paused · lower your arms, then make the T again to resume' : 'Resuming…');
        return;
      }
    } else {
      if (p.pauseSince && now - p.tSeenAt < GRACE) {        // a frame or two lost mid-hold
        progress = Math.max(progress, (now - p.pauseSince) / HOLD);
        continue;
      }
      p.pauseSince = 0;
      p.releaseSince ||= now;
      if (now - p.releaseSince >= RELEASE) p.pauseArmed = true;
    }
  }
  showHold(progress);
}
function showHold(f) {
  holdBar.classList.toggle('on', f > 0);
  if (f <= 0) return;
  holdBar.firstChild.textContent = game.state === 'paused' ? 'Hold the T to resume' : 'Hold the T to pause';
  holdBar.lastChild.firstChild.style.width = Math.min(100, f * 100).toFixed(0) + '%';
}

// Every player holds both hands up for ~1 second → start (or restart) the run.
function checkHandsUp(now) {
  const waiting = game.state === 'ready' || game.state === 'over';
  let everyone = true;
  for (const p of people) {
    const up = waiting && p.lm && handsRaised(p.lm);
    if (!up) { p.handsSince = 0; setBar('hands' + p.i, 0); everyone = false; continue; }
    if (!p.handsSince) p.handsSince = now;
    const f = (now - p.handsSince) / 900;
    setBar('hands' + p.i, f);
    if (f < 1) everyone = false;
  }
  if (waiting && everyone) { people.forEach(p => (p.handsSince = 0)); startRun(); }
}
