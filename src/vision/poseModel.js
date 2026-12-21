// Step 2 of body tracking: run the AI pose model on each video frame.
// MediaPipe Pose Landmarker finds people in the picture and returns 33 "landmarks" per person
// (nose, shoulders, elbows, wrists, hips, knees, ankles…). Each landmark has x and y between 0 and 1
// (fractions of the image width/height). The model runs locally in the browser — no video is uploaded.
import { MEDIAPIPE } from '../config.js';

let landmarker = null;
let lastVideoTime = -1;
export const poseTiming = { ms: 0 };   // how long the last pose detection took (shown in the camera readout)

// Some browsers (often phones) never finish setting up the GPU version: the promise just hangs instead
// of failing. So every step gets a time limit, and a GPU set-up that takes too long falls back to the CPU.
function withTimeout(promise, ms, what) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`${what} took too long`)), ms); }),
  ]).finally(() => clearTimeout(timer));
}

// The model is built once per page. Building a second GPU model next to the first one hangs, so a
// second call (Camera pressed again, or a double-click) reuses the model or the load already under way.
let loading = null;
export function loadPoseModel(numPoses, onStep) {
  if (landmarker) return Promise.resolve();
  return (loading ||= createLandmarker(numPoses, onStep).finally(() => { loading = null; }));
}

// onStep(text) reports progress so the loading screen can say what it is doing.
async function createLandmarker(numPoses, onStep = () => {}) {
  onStep('Downloading the pose library…');
  const mod = await withTimeout(import(MEDIAPIPE.module), 40000, 'Downloading the pose library');
  const { FilesetResolver, PoseLandmarker } = mod.PoseLandmarker ? mod : mod.default;
  const vision = await withTimeout(FilesetResolver.forVisionTasks(MEDIAPIPE.wasm), 40000, 'Preparing the pose library');
  const options = (delegate) => ({
    baseOptions: { modelAssetPath: MEDIAPIPE.model, delegate },   // GPU is faster; CPU is the fallback
    runningMode: 'VIDEO',
    numPoses,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  try {
    onStep('Starting the pose model on the graphics chip…');
    landmarker = await withTimeout(PoseLandmarker.createFromOptions(vision, options('GPU')), 30000, 'GPU set-up');
  } catch (err) {
    console.warn('[pose] GPU set-up failed, using the CPU instead:', err);
    onStep('Graphics chip did not respond · starting on the processor instead…');
    landmarker = await withTimeout(PoseLandmarker.createFromOptions(vision, options('CPU')), 60000, 'Loading the pose model');
  }
}

export const poseModelReady = () => landmarker !== null;

// Returns an array of people (each an array of 33 landmarks), or null if there's no new video frame yet.
export function detectPoses(video, now) {
  if (!landmarker || video.readyState < 2 || video.currentTime === lastVideoTime) return null;
  lastVideoTime = video.currentTime;
  try {
    const t0 = performance.now();
    const result = landmarker.detectForVideo(video, now);
    poseTiming.ms = performance.now() - t0;
    return (result && result.landmarks) || [];
  } catch {
    return null;
  }
}

// Landmark numbers we use (see the MediaPipe pose diagram).
export const LM = { NOSE: 0, L_SHOULDER: 11, R_SHOULDER: 12, L_ELBOW: 13, R_ELBOW: 14, L_WRIST: 15, R_WRIST: 16 };
