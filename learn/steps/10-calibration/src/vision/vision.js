// The body-tracking pipeline, step 10 version: + calibration (learn how you normally stand).
//   webcam frame → pose model → shoulder point → (calibrating? collect samples) → draw lanes + lines
import { WEBCAM_SIZE } from '../config.js';
import { game } from '../game/state.js';
import { resetRun } from '../game/game.js';
import { startWebcam } from './webcam.js';
import { loadPoseModel, detectPoses } from './poseModel.js';
import { people, camInfo, assignPeople, updatePeople } from './tracking.js';
import { resetCalibration, calibrationStep, tryFinishCalibration } from './calibration.js';
import { drawOverlay } from '../ui/overlay.js';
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
    game.state = 'menu';
    screens.menu(`Camera unavailable: ${String(err.message || err)}. You can still play with the keyboard.`);
    return;
  }
  screens.loading('Loading pose model…', "First load downloads ~6 MB; after that it's cached.", 55);
  try {
    await loadPoseModel(1);
  } catch (err) {
    game.state = 'menu';
    screens.menu(`Could not load the pose model (${String(err.message || err)}).`);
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
  if (!found) return;
  updatePeople(assignPeople(found), now);

  const p = people[0];
  if (game.state === 'calibrating') {
    calibrationStep(p);
    const info = tryFinishCalibration();
    if (info) {
      game.state = 'ready';
      resetRun();
      sfx.go();
      screens.calibrated(info);
    }
  }
  drawOverlay();

  // Show how far you've moved from your calibrated position, measured in shoulder-widths.
  if (!p.present) $('camtag').textContent = 'no person detected';
  else if (!p.base) $('camtag').textContent = 'calibrating…';
  else {
    const sideways = (p.s.x - p.base.x) / p.base.w;
    const up = (p.base.y - p.s.y) / p.base.w;
    $('camtag').textContent = `sideways ${sideways.toFixed(2)} · up ${up.toFixed(2)}  (shoulder-widths)`;
  }
}
