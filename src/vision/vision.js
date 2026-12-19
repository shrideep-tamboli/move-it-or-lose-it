// The body-tracking pipeline, run once per frame:
//   webcam frame → pose model → assign people to players → smooth → calibrate OR read gestures → draw overlay
import { PLAYER_COUNT, WEBCAM_SIZE, NAMES } from '../config.js';
import { game } from '../game/state.js';
import { runners } from '../game/runner.js';
import { resetRun, startRun, togglePause } from '../game/game.js';
import { startWebcam } from './webcam.js';
import { loadPoseModel, detectPoses, poseTiming } from './poseModel.js';
import { people, camInfo, assignPeople, updatePeople, detections, lockOnto, rememberLook } from './tracking.js';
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

export async function startCamera() {
  game.mode = 'camera';
  game.state = 'loading';
  screens.loading('Starting camera…', 'Allow camera access when your browser asks.', 15);
  try {
    camInfo.aspect = await startWebcam(video, WEBCAM_SIZE);
    $('camwrap').style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
    document.body.classList.add('camera-on');
  } catch (err) {
    screens.menu(`Camera unavailable: ${String(err.message || err)}. You can still play with the keyboard.`);
    return;
  }
  screens.loading('Loading pose model…', "First load downloads ~6 MB; after that it's cached.", 55);
  try {
    await loadPoseModel(PLAYER_COUNT + 2);   // extra people are detected so they can be ignored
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
// 1 player: always the player. 2 players: left half of the preview = P1, right half = P2.
$('camwrap').title = 'Click a person to lock on to them';
$('camwrap').addEventListener('click', (e) => {
  if (!ready || game.mode !== 'camera') return;
  const box = e.currentTarget.getBoundingClientRect();
  const x = 1 - (e.clientX - box.left) / box.width;   // the preview is mirrored
  const y = (e.clientY - box.top) / box.height;
  const hit = personAt(x, y);
  if (!hit) { toast('No one there · click on a person in the camera view'); return; }
  const i = PLAYER_COUNT === 1 ? 0 : hit.raw.x < camInfo.aspect / 2 ? 0 : 1;
  lockOnto(hit, i, performance.now());
  beginCalibration();
  toast(`${PLAYER_COUNT === 2 ? NAMES[i] + ' · ' : ''}Locked on · stand still for a moment`, 2500);
});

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

// Require a stable release before every hold, including after the countdown.
let lastPauseState;
function checkPauseGesture(now) {
  const canToggle = game.mode === 'camera' && (game.state === 'playing' || game.state === 'paused');
  const changed = lastPauseState !== game.state;
  lastPauseState = game.state;
  for (const p of people) {
    if (changed || !canToggle || !p.present || now - p.pauseFrame > 350) {
      p.pauseArmed = false;
      p.pauseSince = p.releaseSince = 0;
    }
    p.pauseFrame = now;
    if (!canToggle || !p.present || !p.base || !p.lm) continue;
    const tpose = pauseGesture(p.lm);
    if (tpose !== true) {
      p.pauseSince = 0;
      if (tpose === false) {
        p.releaseSince ||= now;
        if (now - p.releaseSince >= 350) p.pauseArmed = true;
      } else p.releaseSince = 0;
      continue;
    }
    p.releaseSince = 0;
    if (!p.pauseArmed) continue;
    if (!p.pauseSince) { p.pauseSince = now; toast(game.state === 'playing' ? 'Hold the T to pause…' : 'Hold the T to resume…', 1000); }
    if (now - p.pauseSince >= 1000) {
      const wasPlaying = game.state === 'playing';
      togglePause();
      p.pauseArmed = false;
      p.pauseSince = 0;
      toast(wasPlaying ? 'Paused · lower your arms, then make the T again to resume' : 'Resuming…');
      return;
    }
  }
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
