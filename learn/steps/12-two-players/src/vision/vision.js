// The body-tracking pipeline, run once per frame:
//   webcam frame → pose model → assign people to players → smooth → calibrate OR read gestures → draw overlay
import { PLAYER_COUNT, WEBCAM_SIZE } from '../config.js';
import { game } from '../game/state.js';
import { runners } from '../game/runner.js';
import { resetRun, startRun } from '../game/game.js';
import { startWebcam } from './webcam.js';
import { loadPoseModel, detectPoses } from './poseModel.js';
import { people, camInfo, assignPeople, updatePeople } from './tracking.js';
import { resetCalibration, calibrationStep, tryFinishCalibration } from './calibration.js';
import { readGestures, handsRaised } from './gestures.js';
import { drawOverlay } from '../ui/overlay.js';
import { updateChips } from '../ui/hud.js';
import { setBar } from '../ui/dom.js';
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
    await loadPoseModel(PLAYER_COUNT);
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
  if (!ready) return;
  const found = detectPoses(video, now);
  if (!found) return;                       // no new video frame yet

  updatePeople(assignPeople(found), now);

  for (const p of people) {
    if (game.state === 'calibrating') calibrationStep(p);
    else if (p.base && p.present) readGestures(p, runners[p.i], now);
  }
  if (game.state === 'calibrating') {
    const info = tryFinishCalibration();
    if (info) {
      game.state = 'ready';
      resetRun();
      sfx.go();
      screens.ready(info);
    }
  }
  checkHandsUp(now);
  drawOverlay();
  updateChips(now);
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
