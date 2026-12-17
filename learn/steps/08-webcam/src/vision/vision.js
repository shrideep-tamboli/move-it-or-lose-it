// The body-tracking pipeline, step 8 version: just get the webcam picture on screen. No AI yet.
import { WEBCAM_SIZE } from '../config.js';
import { game } from '../game/state.js';
import { startWebcam } from './webcam.js';
import * as screens from '../ui/screens.js';
import { $ } from '../utils.js';

const video = $('video');

export async function startCamera() {
  game.mode = 'camera';
  game.state = 'loading';
  screens.loading('Starting camera…', 'Allow camera access when your browser asks.', 30);
  try {
    const aspect = await startWebcam(video, WEBCAM_SIZE);
    $('camwrap').style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
    document.body.classList.add('camera-on');
    $('camtag').textContent = `${video.videoWidth} × ${video.videoHeight} pixels · aspect ${aspect.toFixed(2)}`;
  } catch (err) {
    game.state = 'menu';
    screens.menu(`Camera unavailable: ${String(err.message || err)}. You can still play with the keyboard.`);
    return;
  }
  game.state = 'menu';
  screens.cameraReady('Camera is on 🎥',
    'You can see yourself in the corner, flipped like a mirror. To the computer this is just a grid of coloured pixels. ' +
    'Next step: an AI model that finds your body in those pixels.');
}
