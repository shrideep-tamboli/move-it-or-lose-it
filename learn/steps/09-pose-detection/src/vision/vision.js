// The body-tracking pipeline, step 9 version: run the AI pose model on every frame and draw the skeleton.
//   webcam frame → pose model → 33 landmarks → shoulder point (smoothed) → draw
import { WEBCAM_SIZE } from '../config.js';
import { game } from '../game/state.js';
import { startWebcam } from './webcam.js';
import { loadPoseModel, detectPoses } from './poseModel.js';
import { people, camInfo, assignPeople, updatePeople } from './tracking.js';
import { drawOverlay } from '../ui/overlay.js';
import * as screens from '../ui/screens.js';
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
  game.state = 'menu';
  screens.cameraReady('Pose tracking is on 🦴',
    'Move around and watch the skeleton follow you. The big dot is the middle of your shoulders — ' +
    'the numbers under the preview are its position. That dot is what will control the game.');
}

export function processVision(now) {
  if (!ready) return;
  const found = detectPoses(video, now);
  if (!found) return;                       // no new video frame yet
  updatePeople(assignPeople(found), now);
  drawOverlay();
  const p = people[0];
  $('camtag').textContent = p.present
    ? `shoulders  x ${p.s.x.toFixed(2)}  y ${p.s.y.toFixed(2)}  width ${p.s.w.toFixed(2)}`
    : 'no person detected';
}
