// Step 2 of body tracking: run the AI pose model on each video frame.
// MediaPipe Pose Landmarker finds people in the picture and returns 33 "landmarks" per person
// (nose, shoulders, elbows, wrists, hips, knees, ankles…). Each landmark has x and y between 0 and 1
// (fractions of the image width/height). The model runs locally in the browser — no video is uploaded.
import { MEDIAPIPE } from '../config.js';

let landmarker = null;
let lastVideoTime = -1;
export const poseTiming = { ms: 0 };   // how long the last pose detection took (shown in the camera readout)

export async function loadPoseModel(numPoses) {
  const mod = await import(MEDIAPIPE.module);
  const { FilesetResolver, PoseLandmarker } = mod.PoseLandmarker ? mod : mod.default;
  const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE.wasm);
  const options = (delegate) => ({
    baseOptions: { modelAssetPath: MEDIAPIPE.model, delegate },   // GPU is faster; CPU is the fallback
    runningMode: 'VIDEO',
    numPoses,
    minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  try { landmarker = await PoseLandmarker.createFromOptions(vision, options('GPU')); }
  catch { landmarker = await PoseLandmarker.createFromOptions(vision, options('CPU')); }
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
