// Tiny synthesised sound effects (no audio files needed).
import { PLAYER_COUNT } from './config.js';

let actx = null;
let musicOn = true, nextBeat = 0, step = 0, musicBus = null;
try { musicOn = localStorage.getItem('mioli.music') !== 'off'; } catch { /* storage unavailable */ }
export const musicEnabled = () => musicOn;
export const audioContext = () => actx;   // shared with voices.js
export function setMusicEnabled(on) {
  musicOn = on;
  try { localStorage.setItem('mioli.music', on ? 'on' : 'off'); } catch { /* storage unavailable */ }
  lastGain = -1;
}

// Long electric piano chords over a soft bass and a filtered drum groove.
let ducked = false, lastGain = -1, air;
const chords = [[38,53,57,60,64],[34,53,57,62,65],[41,53,57,60,67],[36,52,55,60,62]];
export function duckMusic(on) { ducked = on; }
export function updateMusic(playing, intensity = 0) {
  if (!actx || actx.state !== 'running') return;
  if (!musicBus) {
    musicBus = actx.createGain(); musicBus.gain.value = 0; musicBus.connect(actx.destination);
    air = actx.createBuffer(1, Math.floor(actx.sampleRate * .16), actx.sampleRate);
    const data = air.getChannelData(0);
    for (let i=0; i<data.length; i++) data[i] = Math.random()*2-1;
  }
  const now = actx.currentTime, target = playing && musicOn ? (ducked ? .065 : .24) : 0;
  if (target !== lastGain) {
    musicBus.gain.setTargetAtTime(target, now, .06);
    lastGain = target;
  }
  if (!target) { nextBeat = 0; step = 0; return; }
  if (nextBeat < now) nextBeat = now + .025;
  const beat = 60 / (98 + 16 * intensity);
  const hz = n => 440 * 2 ** ((n - 69) / 12);
  function sound(t, freq, volume, duration, attack, end) {
    const gain = actx.createGain();
    const source = freq ? actx.createOscillator() : actx.createBufferSource();
    if (freq) {
      source.frequency.setValueAtTime(freq,t);
      if (end) source.frequency.exponentialRampToValueAtTime(end,t+.11);
      source.connect(gain);
    } else {
      source.buffer = air;
      const filter = actx.createBiquadFilter();
      filter.type = 'bandpass'; filter.frequency.value = 3400;
      source.connect(filter).connect(gain);
    }
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(volume,t+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    gain.connect(musicBus); source.start(t); source.stop(t+duration+.01);
  }
  while (nextBeat < now+.22) {
    const t=nextBeat, i=step%8, chord=chords[Math.floor(step/8)%4];
    if (i===0 || i===5) chord.slice(1).forEach((note,j) =>
      sound(t+j*.018,hz(note),i===0?.095:.055,beat*(i===0?6:3),.11));
    if ([0,3,6].includes(i)) sound(t,hz(chord[0]+(i===3?7:0)),.24,beat*1.9,.035);
    if (i===0 || i===4) sound(t,100,.25,.3,.006,42);
    if (i%2) sound(t,0,.04,.09,.004);
    if (i===2 || i===6) sound(t,0,.093,.16,.009);
    step++; nextBeat += beat*.5;
  }
}

// Decoded speech uses the same unlocked audio output as the soundtrack.
const lines = new Map();
let current;
export function loadLine(key) {
  if (!actx || lines.has(key)) return;
  lines.set(key, fetch('assets/commentary/'+key+'.wav')
    .then(r => r.arrayBuffer()).then(bytes => actx.decodeAudioData(bytes)).catch(() => null));
}
export function stopLine() {
  if (current) { current.onended = null; current.stop(); current = null; }
}
export async function playLine(key, valid, done) {
  if (!actx) return false;
  loadLine(key);
  const buffer = await lines.get(key);
  if (!buffer || actx.state !== 'running' || !valid()) return false;
  const src = current = actx.createBufferSource();
  src.buffer = buffer;
  src.connect(actx.destination);
  src.onended = () => { current = null; done(); };
  src.start();
  return true;
}

// Browsers only allow sound after a click or key press, so call this from an input handler.
export function unlockAudio() {
  if (!actx) {
    try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { /* no audio */ }
  }
  if (actx && actx.state === 'suspended') actx.resume();
}

// One "blip": a tone that slides from f0 to f1 Hz and fades out.
function tone(f0, f1, dur, type = 'square', vol = 0.06, delay = 0) {
  if (!actx) return;
  const t = actx.currentTime + delay, osc = actx.createOscillator(), gain = actx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(actx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// A short burst of noise through a low-pass filter that closes as it fades: thuds, crunches and impacts.
// `freq` is where the filter starts, so a low value gives a dull thud and a high one a crunch.
function noise(dur, vol = 0.2, freq = 1200, delay = 0) {
  if (!actx) return;
  const t = actx.currentTime + delay, n = Math.max(1, Math.floor(actx.sampleRate * dur));
  const buf = actx.createBuffer(1, n, actx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const src = actx.createBufferSource(), filter = actx.createBiquadFilter(), gain = actx.createGain();
  src.buffer = buf;
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(freq, t);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.2), t + dur);
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(actx.destination);
  src.start(t);
}

// Coin "ka-ching": two bright bell notes a fourth apart. Coins collected in quick succession climb in
// pitch (a streak), and in 2-player mode each player's coins come from their own side of the speakers.
const coinStreak = [0, 0], coinAt = [-9, -9];
function chime(freq, at, dur, vol, pan) {
  const out = actx.createGain();
  out.gain.setValueAtTime(0.0001, at);
  out.gain.exponentialRampToValueAtTime(vol, at + 0.006);
  out.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  let dest = actx.destination;
  if (pan && actx.createStereoPanner) { const p = actx.createStereoPanner(); p.pan.value = pan; p.connect(dest); dest = p; }
  out.connect(dest);
  for (const [mult, type, level] of [[1, 'triangle', 1], [2, 'sine', 0.35], [3, 'sine', 0.12]]) {   // bell-like partials
    const osc = actx.createOscillator(), g = actx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq * mult, at); g.gain.value = level;
    osc.connect(g).connect(out); osc.start(at); osc.stop(at + dur + 0.02);
  }
}
function coinSound(i = 0) {
  if (!actx) return;
  const k = i ? 1 : 0, t = actx.currentTime;
  coinStreak[k] = t - coinAt[k] < 0.45 ? Math.min(coinStreak[k] + 1, 10) : 0;
  coinAt[k] = t;
  const f = 1046.5 * 2 ** (coinStreak[k] / 12);          // C6, a semitone higher for each coin in a streak
  const pan = PLAYER_COUNT === 2 ? (k ? 0.65 : -0.65) : 0;
  chime(f, t, 0.08, 0.075, pan);
  chime(f * 1.335, t + 0.06, 0.28, 0.075, pan);
}

export const sfx = {
  coin: coinSound,
  jump: () => tone(320, 760, 0.16, 'triangle', 0.09),
  roll: () => tone(240, 110, 0.16, 'sawtooth', 0.035),
  crash: () => { tone(220, 40, 0.55, 'sawtooth', 0.12); tone(90, 30, 0.6, 'square', 0.08); },
  go: () => tone(125, 52, .19, 'sine', .085),
  horn: () => { tone(311, 300, 0.7, 'sawtooth', 0.05); tone(392, 380, 0.7, 'sawtooth', 0.04); },
  power: () => { tone(520, 1040, 0.12, 'triangle', 0.08); setTimeout(() => tone(780, 1560, 0.18, 'triangle', 0.07), 90); },
  shield: () => { tone(900, 200, 0.35, 'sine', 0.1); tone(300, 120, 0.3, 'triangle', 0.06); },
  // Hitting an obstacle: a solid thud, with the pitch dropping away under it.
  bump: () => { noise(0.2, 0.4, 900); tone(170, 45, 0.25, 'sine', 0.24); },
  // The hoverboard takes the hit: a springy "boing" with a thud.
  boardHit: () => { tone(240, 820, 0.24, 'triangle', 0.1); noise(0.12, 0.2, 1400); tone(130, 60, 0.2, 'sine', 0.14, 0.02); },
  // Losing: four notes sliding down.
  lose: () => { [392, 330, 262, 196].forEach((f, i) => tone(f, f * 0.97, 0.34, 'triangle', 0.09, i * 0.2)); },
  win: () => { tone(660, 990, 0.15, 'triangle', 0.08); setTimeout(() => tone(990, 1320, 0.25, 'triangle', 0.08), 150); },
};
