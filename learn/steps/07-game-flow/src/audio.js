// Tiny synthesised sound effects (no audio files needed).

let actx = null;

// Browsers only allow sound after a click or key press, so call this from an input handler.
export function unlockAudio() {
  if (!actx) {
    try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* no audio */ }
  }
  if (actx && actx.state === 'suspended') actx.resume();
}

// One "blip": a tone that slides from f0 to f1 Hz and fades out.
function tone(f0, f1, dur, type = 'square', vol = 0.06) {
  if (!actx) return;
  const t = actx.currentTime, osc = actx.createOscillator(), gain = actx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(actx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  coin: (player = 0) => tone(player ? 1175 : 988, player ? 1760 : 1480, 0.08, 'square', 0.035),
  jump: () => tone(320, 760, 0.16, 'triangle', 0.09),
  roll: () => tone(240, 110, 0.16, 'sawtooth', 0.035),
  crash: () => { tone(220, 40, 0.55, 'sawtooth', 0.12); tone(90, 30, 0.6, 'square', 0.08); },
  beep: () => tone(660, 660, 0.12, 'sine', 0.09),
  go: () => tone(880, 1760, 0.25, 'sine', 0.09),
  win: () => { tone(660, 990, 0.15, 'triangle', 0.08); setTimeout(() => tone(990, 1320, 0.25, 'triangle', 0.08), 150); },
};
