// Step 1 of body tracking: get the webcam picture into a <video> element.

// Returns the video's aspect ratio (width / height) once frames are flowing.
export async function startWebcam(video, { width, height }) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('this browser does not expose the camera here (open the game via http://localhost)');
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    // Ask for a high frame rate: each camera frame is a chance to notice a move sooner.
    video: { width: { ideal: width }, height: { ideal: height }, frameRate: { ideal: 60 }, facingMode: 'user' },
    audio: false,
  });
  video.srcObject = stream;
  await video.play();
  if (!video.videoWidth) await new Promise(r => video.addEventListener('loadedmetadata', r, { once: true }));
  return video.videoWidth / video.videoHeight;
}
