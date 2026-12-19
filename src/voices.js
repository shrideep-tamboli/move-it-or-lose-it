// Character sounds: little vocal efforts ("hoo!", "huh", "oof") and a lane-change whoosh, synthesised
// in the browser, so there are no audio files and every runner can have their own voice.
//
// How a voice is made (a tiny "formant" synthesiser):
//   vocal cords  a buzzy sawtooth tone whose pitch rises or falls through the sound
//   breath       filtered noise, loud at the start for the "h" in "huh" / "hoo"
//   mouth shape  three band-pass filters at the vowel's resonances (formants) turn the buzz into
//                "uh", "oo" or "oh"
import { PLAYER_COUNT } from './config.js';
import { audioContext } from './audio.js';

// Pitch (Hz) and how small the "mouth" is (higher = younger, brighter voice) for each runner.
const CAST = {
  Kai: { pitch: 250, size: 1.12 },
  Mia: { pitch: 330, size: 1.22 },
  Dex: { pitch: 205, size: 1.05 },
  Zip: { pitch: 285, size: 1.16 },
};
// Formant frequencies (Hz) of the vowels used: F1, F2, F3.
const VOWEL = {
  uh: [700, 1220, 2600],     // "huh"
  oo: [330, 880, 2250],      // "hoo"
  oh: [480, 1000, 2450],     // "oof"
};
// Each sound: vowel, length (s), pitch contour (multiples of the runner's pitch over the sound),
// breath at the start (0–1), an "f" hiss at the end, and loudness.
const SOUNDS = {
  huh:   { vowel: 'uh', dur: 0.15, pitch: [1.1, 0.95, 0.8], breath: 0.9, vol: 0.9 },
  hoo:   { vowel: 'oo', dur: 0.24, pitch: [0.95, 1.25, 1.12], breath: 0.7, vol: 0.85 },
  hooo:  { vowel: 'oo', dur: 0.42, pitch: [0.95, 1.45, 1.5, 1.2], breath: 0.7, vol: 0.6 },    // super jump
  oof:   { vowel: 'oh', dur: 0.16, pitch: [1.0, 0.85, 0.68], breath: 0.2, hiss: 0.07, vol: 0.45 },
};

let noise = null;
function noiseBuffer(ctx) {
  if (noise && noise.sampleRate === ctx.sampleRate) return noise;
  noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 1), ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}
function panned(ctx, dest, pan) {
  if (!pan || !ctx.createStereoPanner) return dest;
  const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(dest); return p;
}

// Render one vocal sound into ctx at time `at`. Exported so it can be rendered offline for testing.
export function vocal(ctx, dest, name, who = 'Kai', at = ctx.currentTime, pan = 0, gain = 1) {
  const s = SOUNDS[name], v = CAST[who] || CAST.Kai;
  if (!s) return;
  const out = panned(ctx, dest, pan);
  const master = ctx.createGain(); master.gain.value = 0.32 * s.vol * gain; master.connect(out);
  const h = s.breath ? 0.045 : 0;                   // the "h" comes before the voice starts
  const end = at + h + s.dur;

  // vocal cords
  const src = ctx.createOscillator(); src.type = 'sawtooth';
  const steps = s.pitch.length - 1;
  s.pitch.forEach((m, k) => {
    const t = at + h + (s.dur * k) / steps, f = v.pitch * m;
    if (k === 0) src.frequency.setValueAtTime(f, t); else src.frequency.linearRampToValueAtTime(f, t);
  });
  const vib = ctx.createOscillator(), vibAmt = ctx.createGain();   // a little natural wobble
  vib.frequency.value = 6; vibAmt.gain.value = v.pitch * 0.015; vib.connect(vibAmt).connect(src.frequency);
  const voiceEnv = ctx.createGain();
  voiceEnv.gain.setValueAtTime(0.0001, at + h);
  voiceEnv.gain.exponentialRampToValueAtTime(1, at + h + 0.02);
  voiceEnv.gain.setValueAtTime(1, at + h + s.dur * 0.55);
  voiceEnv.gain.exponentialRampToValueAtTime(0.0001, end);
  src.connect(voiceEnv);

  // mouth shape: three resonances in parallel
  const [f1, f2, f3] = VOWEL[s.vowel].map(f => f * v.size);
  for (const [f, q, level] of [[f1, 7, 1], [f2, 9, 0.55], [f3, 12, 0.22]]) {
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
    const g = ctx.createGain(); g.gain.value = level * 3.2;
    voiceEnv.connect(bp).connect(g).connect(master);
  }

  // breath: an "h" at the start, then a little air under the voice
  const air = ctx.createBufferSource(); air.buffer = noiseBuffer(ctx);
  const airF = ctx.createBiquadFilter(); airF.type = 'bandpass'; airF.frequency.value = f2; airF.Q.value = 1.2;
  const airEnv = ctx.createGain();
  airEnv.gain.setValueAtTime(0.0001, at);
  airEnv.gain.exponentialRampToValueAtTime(0.0001 + 0.5 * s.breath, at + 0.02);
  airEnv.gain.exponentialRampToValueAtTime(0.0001 + 0.08 * s.breath, at + h + 0.04);
  airEnv.gain.exponentialRampToValueAtTime(0.0001, end);
  air.connect(airF).connect(airEnv).connect(master);

  // "f" hiss at the end of "oof"
  if (s.hiss) {
    const hs = ctx.createBufferSource(); hs.buffer = noiseBuffer(ctx);
    const hf = ctx.createBiquadFilter(); hf.type = 'highpass'; hf.frequency.value = 3200;
    const he = ctx.createGain();
    he.gain.setValueAtTime(0.0001, end - 0.03);
    he.gain.exponentialRampToValueAtTime(0.35, end);
    he.gain.exponentialRampToValueAtTime(0.0001, end + s.hiss);
    hs.connect(hf).connect(he).connect(master);
    hs.start(at, 0.3); hs.stop(end + s.hiss + 0.02);
  }

  for (const n of [src, vib]) { n.start(at); n.stop(end + 0.05); }
  air.start(at); air.stop(end + 0.05);
}

// A quick air "whoosh" for a lane change, swept upward, coming from the side you move towards.
export function whoosh(ctx, dest, dir = 1, at = ctx.currentTime, pan = 0) {
  const out = panned(ctx, dest, pan + dir * 0.35);
  const s = ctx.createBufferSource(); s.buffer = noiseBuffer(ctx);
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.6;
  f.frequency.setValueAtTime(500, at); f.frequency.exponentialRampToValueAtTime(2600, at + 0.16);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(0.11, at + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
  s.connect(f).connect(g).connect(out);
  s.start(at, Math.random() * 0.5); s.stop(at + 0.22);
}

// A soft foot thud for a heavy landing.
export function thud(ctx, dest, at = ctx.currentTime, pan = 0) {
  const out = panned(ctx, dest, pan);
  const o = ctx.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(110, at); o.frequency.exponentialRampToValueAtTime(45, at + 0.16);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.3, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
  o.connect(g).connect(out); o.start(at); o.stop(at + 0.22);
}

// ---- recorded clips ----
// Real voice recordings, listed in assets/voices/manifest.json (see assets/voices/README.md):
//   { "sets": { "male":   { "jump": [...], "bigjump": [...], "roll": [...], "land": [...] },
//               "female": { ... } },
//     "rates": { "land": 0.85, ... },   // optional playback speed per action (a set may have its own)
//     "whoosh": [...], "gain": 1 }
// Kai, Dex and Zip use the male set, Mia the female one; each plays it at a slightly different speed
// so the runners don't sound identical. Anything missing falls back to the synthesised sounds above.
const CAST_CLIPS = {
  Kai: { set: 'male', rate: 1.08 },
  Mia: { set: 'female', rate: 1.0 },
  Dex: { set: 'male', rate: 0.93 },
  Zip: { set: 'male', rate: 1.17 },
};
const ACTION = { hoo: 'jump', hooo: 'bigjump', huh: 'roll', oof: 'land' };
let manifest = null, loading = null;
const buffers = new Map(), lastClip = new Map();

// Fetch and decode every clip once (called when audio starts; safe to call again).
export function loadClips() {
  const ctx = audioContext();
  if (!ctx || loading) return loading;
  loading = fetch('assets/voices/manifest.json')
    .then(r => (r.ok ? r.json() : null))
    .then(m => {
      manifest = m;
      if (!m) return;
      const files = new Set(m.whoosh || []);
      for (const set of Object.values(m.sets || {})) for (const list of Object.values(set)) if (Array.isArray(list)) list.forEach(f => files.add(f));
      return Promise.all([...files].map(f => fetch('assets/voices/' + f)
        .then(r => (r.ok ? r.arrayBuffer() : Promise.reject()))
        .then(b => ctx.decodeAudioData(b))
        .then(buf => buffers.set(f, buf))
        .catch(() => { /* a missing clip just uses the fallback */ })));
    })
    .catch(() => { manifest = null; });
  return loading;
}
export const clipsReady = () => buffers.size > 0;

// Play a random clip from `list` (never the same one twice in a row). Returns false if none loaded.
function playClip(ctx, list, key, rate, pan, gain = 1) {
  const ready = (list || []).filter(f => buffers.has(f));
  if (!ready.length) return false;
  const options = ready.length > 1 ? ready.filter(f => f !== lastClip.get(key)) : ready;
  const file = options[Math.floor(Math.random() * options.length)];
  lastClip.set(key, file);
  const src = ctx.createBufferSource();
  src.buffer = buffers.get(file);
  src.playbackRate.value = rate;
  const g = ctx.createGain(); g.gain.value = gain * (manifest?.gain ?? 1);
  src.connect(g).connect(panned(ctx, ctx.destination, pan));
  src.start();
  return true;
}

// ---- used by the game ----
const lastVoice = [-9, -9];
export const recent = [];   // the last few sounds played (handy in the browser console)
const log = (name, i, how) => { recent.push({ name, player: i, how, at: +performance.now().toFixed(0) }); if (recent.length > 20) recent.shift(); };
const side = (i) => (PLAYER_COUNT === 2 ? (i ? 0.6 : -0.6) : 0);

// name: 'huh' | 'hoo' | 'hooo' | 'oof'. who: the runner's character. i: player index.
// A new sound doesn't start within ~0.2 s of the last one from the same runner (no machine-gunning),
// except the landing "oof", which always plays.
export function say(name, who, i = 0) {
  const ctx = audioContext();
  if (!ctx || ctx.state !== 'running') return;
  loadClips();
  const t = ctx.currentTime;
  if (name !== 'oof' && t - lastVoice[i] < 0.2) return;
  lastVoice[i] = t;
  const c = CAST_CLIPS[who] || CAST_CLIPS.Kai, set = manifest?.sets?.[c.set];
  const list = set?.[ACTION[name]]?.length ? set[ACTION[name]] : name === 'hooo' ? set?.jump : null;
  const rate = c.rate * (set?.rates?.[ACTION[name]] ?? manifest?.rates?.[ACTION[name]] ?? 1) * (name === 'hooo' && !set?.bigjump?.length ? 1.12 : 1) * (0.97 + Math.random() * 0.06);
  const played = playClip(ctx, list, c.set + name, rate, side(i));
  log(name, i, played ? 'clip' : 'synth');
  if (!played) vocal(ctx, ctx.destination, name, who, t, side(i));
  if (name === 'oof') thud(ctx, ctx.destination, t, side(i));
}

export function laneWhoosh(dir, i = 0) {
  const ctx = audioContext();
  if (!ctx || ctx.state !== 'running') return;
  loadClips();
  const played = playClip(ctx, manifest?.whoosh, 'whoosh', 0.95 + Math.random() * 0.15, side(i) + dir * 0.35, 0.8);
  log(dir > 0 ? 'whoosh→' : 'whoosh←', i, played ? 'clip' : 'synth');
  if (!played) whoosh(ctx, ctx.destination, dir, ctx.currentTime, side(i));
}
