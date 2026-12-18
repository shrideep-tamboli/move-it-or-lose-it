import { commandStream, hints } from './commands.js';
import { micMix, unlockAudio, loadLine, playLine, stopLine, duckMusic } from './audio.js';
import { course } from './game/course.js';
import { LANE_X, ROOF_Y } from './config.js';
import { game } from './game/state.js';
import { runners, setLane, jump, roll } from './game/runner.js';
import { startRun, togglePause } from './game/game.js';
import { toast } from './ui/dom.js';
import { store } from './utils.js';

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const synth = window.speechSynthesis;
let mic, listening = false, retries = 0, timer, enabled = store.get('mioli.announcer', true);
let previousState, distance, coins, difficulty, lastCall = -Infinity, record, power;
let generation, generated = {}, nextRequest = 0;
const booth = document.createElement('aside');
booth.id = 'booth';
booth.innerHTML = '<button id="liveMic" hidden>● Mic on</button><span role="status"></span>';
document.body.append(booth);
const live = booth.firstElementChild, caption = booth.lastElementChild;
const localLanguages = new Set();
async function checkLanguage(lang) {
  if (!Recognition?.available) return;
  try {
    const status = await Recognition.available({langs:[lang],processLocally:true});
    if (status === 'available') localLanguages.add(lang);
  } catch { /* Default browser recognition remains available. */ }
}
let hide, heardTimer, laneOrigin;
const locales = ['en-IN','en-US','en-GB','en-AU'];
let locale = store.get('mioli.lang', locales.includes(navigator.language) ? navigator.language : 'en-US');
if (!locales.includes(locale)) locale = 'en-US';
checkLanguage(locale);
function heard(text, action) {
  if (!text || !listening) return;
  clearTimeout(heardTimer);
  live.textContent = action ? '● ' + action.toUpperCase() : 'Heard “' + text + '”';
  heardTimer = setTimeout(sync, 1050);
}
document.addEventListener('change', e => {
  if (e.target.id !== 'speechLang') return;
  locale = e.target.value;
  store.set('mioli.lang', locale);
  checkLanguage(locale);
  if (mic) { stop(); toggleMic(); }
  e.target.blur();
});
function sync() {
  const play = document.querySelector('[data-play-voice]');
  if (play) {
    play.disabled = !Recognition || (!!mic && !listening);
    play.textContent = !Recognition ? 'Voice unavailable' : mic && !listening ? 'Connecting mic…' : 'Play with voice';
  }
  micMix(!!mic);
  const selector = document.getElementById('speechLang');
  if (selector) selector.value = locale;
  live.hidden = !mic;
  live.textContent = listening ? '● Mic on' : 'Connecting…';
  for (const b of document.querySelectorAll('[data-voice]')) {
    const voice = b.dataset.voice === 'mic', active = voice ? !!mic : enabled;
    b.textContent = voice ? (!Recognition ? 'Mic unavailable' : mic ? 'Mic on' : 'Mic off') : enabled ? 'Commentary on' : 'Commentary off';
    b.disabled = voice && !Recognition;
    b.classList.toggle('on', active);
    b.setAttribute('aria-pressed', String(active));
  }
}
export function voiceControls() {
  queueMicrotask(sync);
  return '<div class="quality voice"><span>Audio</span><button class="seg" data-voice="mic">Mic off</button><button class="seg" data-voice="cast">Commentary</button><button class="seg" data-preview>Hear voice</button></div>' +
    '<label class="speechLang">Voice recognition <select id="speechLang"><option value="en-IN">English (India)</option><option value="en-US">English (US)</option><option value="en-GB">English (UK)</option><option value="en-AU">English (Australia)</option></select></label>' +
    '<p class="note">Say “move left”, “go right”, “middle”, “up” or “down”. You can also say “start”, “left”, “right”, “jump”, “duck”, “pause” or “resume”. Say “restart” after a crash. V toggles the mic, B toggles commentary. Voice moves P1 in a race. Use headphones. Your browser may send speech online for recognition.</p>';
}
function stop(message) {
  clearTimeout(timer);
  const old = mic;
  mic = null; listening = false;
  old?.abort();
  sync();
  if (message) toast(message, 3500);
}
function command(word, previous) {
  if (word === 'start' && game.state === 'menu') {
    game.mode = 'keyboard';
    return startRun();
  }
  if (word === 'pause' && game.state === 'playing' || word === 'resume' && game.state === 'paused') return togglePause();
  if (word === 'restart' && game.state === 'over' || word === 'start' && game.state === 'ready') return startRun();
  if (game.state !== 'playing') return;
  const r = runners[0];
  if (word === 'left' || word === 'right' || word === 'center') {
    if (!['left','right','center'].includes(previous)) laneOrigin = r.wantLane;
    const target = word === 'center' ? 1 : laneOrigin + (word === 'left' ? -1 : 1);
    setLane(r, Math.max(0, Math.min(2, target)));
    r.voiceGlide = .24;
  }
  else if (word === 'jump') jump(r);
  else if (word === 'duck' || word === 'roll') roll(r);
  else return;

}
function launchVoice() {
  if (game.state !== 'menu') return;
  game.mode = 'voice';
  startRun();
  toast('Say left, right, jump or duck · V turns off the mic', 3500);
}
function toggleMic(launch = false) {
  if (mic) return stop();
  if (!Recognition) return toast('Voice recognition unavailable in this browser.');
  const rec = mic = new Recognition();
  rec.lang = locale; rec.maxAlternatives = 4; rec.continuous = true; rec.interimResults = true;
  retries = 0;
  // Use installed on-device recognition when the browser confirms availability.
  // No download or wait on the critical path.
  let started = 0, receive, localFailed = false;
  function configure() {
    if (rec.processLocally && 'phrases' in rec && window.SpeechRecognitionPhrase) {
      try {
        rec.phrases = [...hints, 'up','down','middle','roll'].map(w => new SpeechRecognitionPhrase(w, 5));
      } catch { /* Some recognizers only accept plain transcripts. */ }
    }
  }
  function begin() {
    if (mic !== rec) return;
    receive = commandStream(command, heard); started = performance.now();
    try { rec.start(); } catch { stop('Could not start the microphone.'); }
  }
  rec.onstart = () => {
    if (mic !== rec) return;
    listening = true; sync();
    if (launch) { launch = false; launchVoice(); }
  };
  rec.onresult = e => {
    if (mic !== rec) return;
    retries = 0;
    receive(e);
  };
  rec.onspeechstart = () => {
    if (mic === rec) { clearTimeout(heardTimer); live.textContent = '● Listening…'; }
  };
  rec.onspeechend = () => { if (mic === rec) heardTimer = setTimeout(sync, 900); };
  rec.onerror = e => {
    if (mic !== rec) return;
    if (e.error === 'phrases-not-supported') { rec.phrases = []; return; }
    if (rec.processLocally && !localFailed && ['language-not-supported','service-not-allowed'].includes(e.error)) {
      localFailed = true; rec.processLocally = false; return;
    }
    if (e.error === 'network' && retries < 2) { retries++; started = performance.now(); return; }
    if (mic === rec && !['no-speech','aborted'].includes(e.error)) stop('Mic stopped · ' + e.error + '. Check browser permissions or connection.');
  };
  rec.onend = () => {
    if (mic !== rec) return;
    listening = false; sync();
    retries = performance.now() - started < 1500 ? retries + 1 : 0;
    if (retries > 2) return stop('Mic disconnected. Press V to retry.');
    timer = setTimeout(begin, retries ? 220 * retries : 35);
  };
  sync();
  if (localLanguages.has(locale)) rec.processLocally = true;
  configure();
  begin();
}
let ticket = 0, speech, watchdog;
function silence() {
  ticket++; clearTimeout(watchdog); stopLine(); duckMusic(false);
  if (speech) { speech = null; synth?.cancel(); }
  clearTimeout(hide); caption.textContent = '';
}
function toggleCast() {
  enabled = !enabled;
  store.set('mioli.announcer', enabled);
  if (enabled) preview();
  if (!enabled) { silence(); generation?.abort(); }
  sync(); toast(enabled ? 'Commentary on' : 'Commentary off');
}
function preview() {
  unlockAudio();
  announce('preview', performance.now());
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-play-voice]')) {
    unlockAudio();
    if (enabled) ['go','finish','clear','under','roof'].forEach(loadLine);
    if (listening) launchVoice();
    else if (!mic) toggleMic(true);
    return;
  }
  if (e.target.closest('[data-preview]')) preview();
  if (e.target.closest('[data-action], [data-voice]')) {
    unlockAudio();
    if (enabled) ['go','finish','clear','under','roof'].forEach(loadLine);
  }
});
live.onclick = () => stop();
document.addEventListener('click', e => {
  const control = e.target.closest('[data-voice]');
  if (!control) return;
  control.dataset.voice === 'mic' ? toggleMic() : toggleCast();
  control.blur();
});
document.addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.code === 'KeyV') toggleMic();
  if (e.code === 'KeyB') toggleCast();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { stop(); silence(); } });
window.addEventListener('pagehide', () => { stop(); silence(); generation?.abort(); });

// Prepare short calls in advance. Game events always choose the line synchronously.
const calls = {
  go: 'The race is on!',
  coins: 'Another ten coins in the bag!',
  pace: 'The pace is picking up!',
  power: 'Power-up collected!',
  distance: 'Another hundred metres down!',
  best: 'A new personal best!',
};
const matches = {
  go: /race|running|underway/i, coins: /(ten|10) (more )?coins/i,
  pace: /speed|pace|faster/i, power: /power[ -]?up/i,
  distance: /(hundred|100) (more )?met(er|re)s/i, best: /new (personal )?(best|record)/i,
};
async function prepare(now) {
  if (generation || now < nextRequest || !(['localhost','127.0.0.1'].includes(location.hostname) || new URLSearchParams(location.search).get('ollama') === '1')) return;
  nextRequest = now + 90000;
  generation = new AbortController();
  const timeout = setTimeout(() => generation.abort(), 60000);
  try {
    const res = await fetch('http://127.0.0.1:11434/api/generate', {
      method: 'POST', headers: {'Content-Type':'application/json'}, signal: generation.signal,
      body: JSON.stringify({
        model: 'llama3.2:3b', stream: false,
        format: {type:'object', required:Object.keys(calls), additionalProperties:false,
          properties:Object.fromEntries(Object.keys(calls).map(k => [k, {type:'string'}]))},
        options: {temperature: 0.8, num_predict: 190, num_thread: 2},
        prompt: 'You are a friendly sports announcer for a railway running game. Rewrite each English line with fresh energy. Return only a JSON object with the exact same keys. Preserve each event and quantity. Each value is a single sentence of 3 to 8 words. No commands, insults, extra facts or emojis. ' + JSON.stringify(calls)
      })
    });
    if (!res.ok) return;
    const lines = JSON.parse((await res.json()).response);
    for (const key of Object.keys(calls)) {
      const line = lines[key];
      if (typeof line === 'string' && matches[key].test(line) && !/will|soon|almost|about to|finish line/i.test(line) &&
          line.length <= 65 && line.trim().split(/\s+/).length >= 3 &&
          !/\b(left|right|jump|duck|roll|pause|resume|restart|start)\b/i.test(line)) generated[key] = line;
    }
  } catch { /* Local model unavailable or still loading. Keep the built-in calls. */ }
  finally { clearTimeout(timeout); generation = null; }
}
const fixed = {
  preview:'Commentary is ready. See you on the track!', clear:'Clean over the hurdle!',
  under:'Straight under the gate!', roof:'Up onto the rooftops!', finish:'That run is over!',
  winner1:'Player one wins!', winner2:'Player two wins!', draw:'What a draw!'
};
function announce(event, now) {
  silence();
  const id = ticket, valid = () => id === ticket;
  const base = fixed[event] || calls[event], line = generated[event] || base;
  delete generated[event];
  caption.textContent = line;
  lastCall = now;
  duckMusic(true);
  function done() {
    if (!valid()) return;
    clearTimeout(watchdog); duckMusic(false); speech = null;
    hide = setTimeout(() => caption.textContent = '', 650);
  }
  let triedClip = false, triedSpeech = false;
  function failed() {
    if (!valid()) return;
    done(); clearTimeout(hide);
    caption.textContent = base + ' · Voice unavailable';
    hide = setTimeout(() => caption.textContent = '', 3200);
  }
  async function clip() {
    if (!valid()) return;
    if (triedClip) return failed();
    triedClip = true;
    caption.textContent = base;
    if (!await playLine(event, valid, done).catch(() => false) && valid()) speak();
  }
  function speak() {
    if (!valid()) return;
    if (triedSpeech || !synth || !window.SpeechSynthesisUtterance) return clip();
    triedSpeech = true;
    caption.textContent = line;
    const u = speech = new SpeechSynthesisUtterance(line);
    u.lang = 'en-US'; u.rate = 1.07;
    const local = synth.getVoices().find(v => v.localService && /^en/i.test(v.lang));
    if (local) u.voice = local;
    function fallback() {
      if (!valid() || speech !== u) return;
      clearTimeout(watchdog); speech = null; synth.cancel(); clip();
    }
    u.onerror = fallback;
    u.onstart = () => { if (speech === u) clearTimeout(watchdog); };
    u.onend = () => { if (speech === u) done(); };
    watchdog = setTimeout(fallback, 1000);
    try { synth.resume(); synth.speak(u); } catch { fallback(); }
  }
  // Recorded calls work even when the browser has no speech synthesis voices.
  if (line === base) clip(); else speak();
}
let queued, wasRoof = false;
export function updateVoice(now, best) {
  const state = game.state, changed = previousState !== state;
  previousState = state;
  if (changed && state !== 'playing') { silence(); queued = null; }
  if (!enabled || document.hidden) return;
  if (state === 'countdown' || state === 'playing') prepare(now);
  const solo = runners.length === 1;
  if (state === 'over' && changed) {
    announce(solo ? 'finish' : game.losers.length === 2 ? 'draw' : 'winner'+(2-game.losers[0]), now);
  }
  if (state !== 'playing') return;
  const metres = Math.floor(game.d / 100), count = Math.floor(runners[0].coins / 10);
  const boost = runners.some(r => Object.values(r.power).some(t => t > 0));
  const roof = runners.some(r => r.ground >= ROOF_Y - .01);
  const fresh = changed && game.d < 2;
  if (fresh) record = solo && best > 0 ? best : Infinity;
  const passed = course.obstacles.find(o => ['hurdle','gate'].includes(o.type) &&
    game.prevD < o.s + .65 && game.d >= o.s + .65 &&
    runners.some(r => !r.jetT && !r.invuln && Math.abs(r.x-LANE_X[o.lane]) < .95 &&
      (o.type === 'gate' ? r.poseDuck || r.rollT > 0 : r.y > .85)));
  const event = fresh ? 'go' : game.score > record ? 'best' :
    game.ai.label !== difficulty && game.ai.label !== 'BEGINNER' ? 'pace' :
    boost && !power ? 'power' : solo && count > coins ? 'coins' : metres > distance ? 'distance' :
    roof && !wasRoof && !mic ? 'roof' : passed ? (passed.type === 'gate' ? 'under' : 'clear') : '';
  distance = metres; coins = count; power = boost; difficulty = game.ai.label; wasRoof = roof;
  if (event === 'best') record = Infinity;
  if (event && queued?.event !== 'best') queued = {event, time:now};
  if (queued && (fresh || now - lastCall > 3500)) {
    if (now - queued.time < 2100 || queued.event === 'best') announce(queued.event, now);
    queued = null;
  }
}
