// The message cards: menu, loading, calibration, ready, paused, player lost, game over.
// Buttons use data-action="..." and are handled in ui/input.js.
import { PLAYER_COUNT, NAMES, COLORS, CHARACTERS, chosenCharacters } from '../config.js';
import { assets } from '../world/assets.js';
import { showCard } from './dom.js';
import { graphics } from '../world/post.js';
import { musicEnabled } from '../audio.js';
import { voiceControls } from '../voice.js';
import { names, displayName, BADGES, badgesOf, checkName } from '../progress.js';
import { game } from '../game/state.js';
import { boardLabel, boardId, todayUTC, leaderboard } from '../leaderboard.js';

const DUO = PLAYER_COUNT === 2;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const who = (i) => `<span style="color:${COLORS[i]}">${esc(displayName(i))}</span>`;

// Name fields (required before playing). In 2-player mode, one per player.
const nameFields = () => `<div class="names">${(DUO ? [0, 1] : [0]).map(i => `
  <label class="namefield${DUO ? ' p' + (i + 1) : ''}"><span>${DUO ? NAMES[i] + ' name' : 'Your name'}</span>
    <input id="name${i}" maxlength="14" autocomplete="off" spellcheck="false" placeholder="${DUO ? 'Player ' + (i + 1) : 'Type your name'}" value="${esc(names[i])}">
  </label>`).join('')}
  <p class="note">Names appear on the public leaderboard. A first name or nickname is best.</p></div>`;
// Endless or today's daily challenge (1 player).
const runModes = () => `
  <div class="quality" role="group" aria-label="Run mode">
    <span>Mode</span>
    ${[['endless', 'Endless'], ['daily', 'Daily challenge']].map(([m, label]) => `<button class="seg${game.runMode === m ? ' on' : ''}" data-action="runmode" data-m="${m}" aria-pressed="${game.runMode === m}">${label}</button>`).join('')}
    <button class="seg" data-action="leaderboard">🏆 Leaderboard</button>
  </div>
  ${game.runMode === 'daily' ? `<p class="note">Today's course (${todayUTC()}, UTC) is the same for everyone, with its own leaderboard.</p>` : ''}`;
// Badge shelf for the player whose name is typed in.
const badgeShelf = () => {
  const n = checkName(names[0]).name;
  if (DUO || !n) return '';
  const have = new Set(badgesOf(n));
  return `<details class="note badges"><summary>Badges · ${have.size}/${BADGES.length}</summary>
    <div class="badgegrid">${BADGES.map(b => `<span class="badge-item${have.has(b.id) ? ' got' : ''}" title="${esc(b.hint)}">${b.icon} ${esc(b.name)}</span>`).join('')}</div></details>`;
};
import { BOT_LEVELS, botSettings } from '../game/bot.js';
const MOVES = (side = 'Step sideways to switch lanes', up = 'Hop to jump hurdles', down = 'Squat to roll under gates') => `
  <ul class="moves">
    <li><b>Step</b>${side.replace(/^Step\s*/i, '')}</li>
    <li><b>Hop</b>${up.replace(/^Hop\s*/i, '')}</li>
    <li><b>Squat</b>${down.replace(/^Squat\s*/i, '')}</li>
    <li><b>Hand up</b>to ride a hoverboard</li>
    <li><b>Arms out (T)</b>for 1 s to pause</li>
  </ul>`;
const SOLO_GUIDE = `
  <details class="note"><summary>How to play and controls</summary>
    <p>Step left or right to change lanes. Use ← / → or A / D on the keyboard.</p>
    <p>Hop over hurdles with ↑, W or Space. Squat under low gates with ↓ or S.</p>
    <p>Move around trains or follow a ramp onto the roof. Collect coins and glowing power-ups. Press P or Escape to pause. On camera, stretch both arms straight out to the sides (a T) for one second to pause, and again to resume.</p>
    <p>You carry hoverboards: one at the start and another every 500 m (up to three). Raise one hand above your head for half a second, or press E, to ride one. It takes one hit for you.</p>
  </details>`;
const quality = () => `
  <div class="quality" role="group" aria-label="Graphics quality">
    <span>Graphics</span>
    ${['low', 'high', 'ultra'].map(q => `<button class="seg${graphics.quality === q ? ' on' : ''}" data-action="quality" data-q="${q}" aria-pressed="${graphics.quality === q}">${q[0].toUpperCase() + q.slice(1)}</button>`).join('')}
    <button class="seg${musicEnabled() ? ' on' : ''}" data-action="music" aria-pressed="${musicEnabled()}">Music ${musicEnabled() ? 'On' : 'Off'}</button>
  </div>`;
const handBars = () => duoHumans()
  ? `<div class="pair" style="margin:4px 0">
       <div><div class="who p1">P1</div><div class="bar p1"><i id="hands0"></i></div></div>
       <div><div class="who p2">P2</div><div class="bar p2"><i id="hands1"></i></div></div>
     </div>`
  : `<div class="bar"><i id="hands0"></i></div>`;

// Character picker: one row of portraits per player. Clicking one swaps the runner straight away.
const picker = () => `<div class="pickwrap">${chosenCharacters.map((sel, p) => `
  <div class="picker">
    ${DUO ? `<div class="who p${p + 1}">${NAMES[p]}</div>` : ''}
    <div class="chars">${CHARACTERS.map(c => `
      <button class="char${c.id === sel ? ' on' : ''}" data-action="pick" data-player="${p}" data-char="${c.id}" style="--c:${c.color}" title="${c.tag}">
        ${assets.portraits[c.id] ? `<img src="${assets.portraits[c.id]}" alt="">` : '<i></i>'}<b>${c.id}</b>
      </button>`).join('')}
    </div>
  </div>`).join('')}</div>`;

// 2-player page: race a computer-controlled P2 instead of a friend.
const botBlock = () => `
  <div class="quality" role="group" aria-label="Bot level">
    <span>Race a bot</span>
    ${Object.entries(BOT_LEVELS).map(([id, l]) => `<button class="seg${botSettings.level === id ? ' on' : ''}" data-action="botLevel" data-level="${id}" aria-pressed="${botSettings.level === id}">${l.label}</button>`).join('')}
  </div>
  <div class="actions">
    <button class="btn" data-action="botCamera">Bot race · camera</button>
    <button class="btn" data-action="botKeyboard">Bot race · keyboard</button>
  </div>
  <p class="note">The bot takes the P2 side and plays by the same rules, but it can misjudge a jump or freeze at a train, so you can beat it.</p>`;

let lastError = '';
export function menu(error = lastError) {
  lastError = error;
  showCard(DUO ? `
    <h1 class="title">Move it<br>or lose it</h1>
    <p class="lede">Two players, one camera, two trains of thought. Race side by side. <strong>First to crash loses.</strong></p>
    ${picker()}
    ${MOVES()}
    <p>Stand side by side about 2.5 m from the camera with an arm's length between you.
       <strong style="color:var(--p1)">Left is P1</strong>, <strong style="color:var(--p2)">right is P2</strong>.</p>
    ${nameFields()}
    <div class="quality"><span>Rated races</span><button class="seg" data-action="leaderboard">🏆 Leaderboard</button></div>
    <div class="actions">
      <button class="btn primary" data-action="camera">Race with camera</button>
      <button class="btn" data-action="keyboard">Race with keyboard</button>
      <a class="btn ghost" href="index.html">1 player</a>
    </div>
    ${botBlock()}
    ${quality()}
    ${voiceControls()}
    <p class="note err">${error}</p>
    <p class="note">The camera is read on this computer only. Nothing is uploaded.</p>
  ` : `
    <h1 class="title">Move it<br>or lose it</h1>
    <p class="lede">The train won't stop. Your body is the controller: step, hop and squat past it.</p>
    ${picker()}
    ${MOVES()}
    ${SOLO_GUIDE}
    ${nameFields()}
    ${runModes()}
    <div class="actions">
      <button class="btn primary" data-action="camera">Play with camera</button>
      <button class="btn" data-action="keyboard">Play with keyboard</button>
      <a class="btn ghost" href="duo.html">2 players</a>
    </div>
    ${badgeShelf()}
    ${quality()}
    ${voiceControls()}
    <p class="note err">${error}</p>
    <p class="note">The camera is read on this computer only. Nothing is uploaded.</p>
  `, 'menu');
}

export function loadFailed() {
  showCard(`<h2>Couldn't load the 3D models</h2>
    <p>Open the game through a local web server (use the <strong>.command</strong> launcher on Mac or <strong>.bat</strong> on Windows, or run
    <kbd>python3 serve.py</kbd>) and visit <strong>http://localhost:8765</strong>. Opening the file directly won't work.</p>
    <p class="note">The 3D library loads from the internet the first time, so you need a connection.</p>`);
}

export function loading(title, text, percent) {
  showCard(`<h2>${title}</h2><p>${text}</p><div class="bar"><i style="width:${percent}%"></i></div>`);
}

export function calibration() {
  showCard(duoHumans() ? `
    <h2>Calibrating both players</h2>
    <p>Stand <strong>side by side</strong> about 2.5 m back, with space between you to step sideways.
       Shoulders (ideally down to the knees) visible. <strong>Hold still.</strong></p>
    <p class="note">The game locks on to the two people nearest the camera; anyone else is ignored. Wrong people? In the camera preview above, <strong>click P1, then P2</strong>.</p>
    <div class="pair">
      <div><div class="who p1">P1</div><div class="st" id="cst0">Looking…</div><div class="bar p1"><i id="cbar0"></i></div></div>
      <div><div class="who p2">P2</div><div class="st" id="cst1">Looking…</div><div class="bar p2"><i id="cbar1"></i></div></div>
    </div>
    <p class="note" id="calibWarn"></p>
  ` : `
    <h2>Calibrating</h2>
    <p>Stand <strong>about 2 metres back</strong>, in the <strong>middle</strong> of the camera view,
       with your head and shoulders (ideally down to your knees) visible. Leave room to step left and right.</p>
    <p class="note">The game locks on to the person nearest the camera; anyone else is ignored. Wrong person? Click yourself in the camera preview.</p>
    <p id="cst0"><strong>Stand still…</strong></p>
    <div class="bar"><i id="cbar0"></i></div>
  `);
}

export function ready({ offCenter }) {
  showCard(`
    <h2>${duoHumans() ? 'Both players calibrated' : "You're calibrated"}</h2>
    ${offCenter ? `<p class="err">You're quite far to the ${offCenter} of the frame — side-steps may go out of view. Press <kbd>C</kbd> to recalibrate nearer the middle.</p>` : ''}
    ${MOVES('Step sideways: where you stand is your lane', 'Hop up', 'Squat down')}
    <p>The game is now locked on to ${duoHumans() ? 'you two' : 'you'} (including your clothing colours): other people in view are ignored. To switch, click the right person in the camera preview.</p>
    <p>To pause, stretch both arms straight out to the sides (a T) for one second.</p>
    <p>Try it now — ${duoHumans() ? 'each runner copies its player' : 'the runner copies you'}.</p>
    <p><strong>${duoHumans() ? 'Both players raise both hands' : 'Raise both hands'}</strong> above your head${duoHumans() ? 's' : ''} to start</p>
    ${handBars()}
    <p class="note">or press <kbd>Space</kbd></p>
  `);
}

export function paused() {
  showCard(`<h2>Paused</h2><p>In camera mode, lower your arms, then hold the T (arms straight out to the sides) for one second to resume.</p>${voiceControls()}<button class="btn primary" data-action="resume">Resume</button>`);
}

export function lost(missing) {
  showCard(duoHumans()
    ? `<h2>Where did ${missing.map(who).join(' and ')} go?</h2>
       <p>Both players need to be in view. Step back into the camera frame to keep racing.</p>`
    : `<h2>Where did you go?</h2><p>Step back into the camera view to keep running. Not being picked up? Click yourself in the camera preview.</p>`);
}

// What you did this run: combo, moves and (camera only) an estimated calorie burn.
const runSummary = (run) => `
  <div class="runsum">
    <span><b>${run.distance}</b> m</span>
    <span>best combo <b>${run.bestCombo}</b></span>
    <span><b>${run.jumps}</b> jumps</span>
    <span><b>${run.ducks}</b> ${run.camera ? 'squats' : 'rolls'}</span>
    <span><b>${run.steps}</b> side-steps</span>
    ${run.calories != null ? `<span title="Rough estimate for a 60 kg player">≈ <b>${run.calories}</b> kcal</span>` : ''}
  </div>`;
const badgeList = (list) => list?.length ? `<div class="newbadges">${list.map(b => `<span class="badge-item got">${b.icon} ${esc(b.name)}</span>`).join('')}</div>` : '';

export function soloGameOver({ score, coins, best, isBest, camera, tip, summary, run, board }) {
  showCard(`
    <h2 class="big-h">${isBest ? 'New best' : 'You lost it'}</h2>
    <div class="stats">
      <div><small>SCORE</small>${score}</div>
      <div><small>COINS</small>${coins}</div>
      <div><small>BEST</small>${best}</div>
    </div>
    ${run ? runSummary(run) : ''}
    ${run?.badges?.length ? `<p class="note">New badge${run.badges.length > 1 ? 's' : ''}!</p>${badgeList(run.badges)}` : ''}
    <div class="lb" id="lbbox"><h3>${esc(boardLabel(board || 'endless-keyboard'))}</h3>
      <p class="note">${checkName(run?.name).name ? 'Saving your score…' : 'Add your name on the menu to join the leaderboard.'}</p></div>
    ${summary ? `<div class="crash-summary"><h3>Crash summary</h3>
      <p>${summary.name} in the ${summary.lane} lane at ${summary.distance} m. You were ${summary.action} at impact.</p>
      <p><strong>Next time</strong> ${summary.advice}</p></div>` : tip ? `<p class="note">Coach · ${tip}</p>` : ''}
    ${camera ? `<p><strong>Raise both hands</strong> above your head to run again</p>${handBars()}` : ''}
    <p class="note">or press <kbd>Space</kbd></p>
    <button class="btn primary" data-action="run">Run again</button>
    ${camera ? '<button class="btn" data-action="recalibrate">Recalibrate</button>' : ''}
    <button class="btn" data-action="menu">Change runner</button>
  `);
}

export function duoGameOver({ losers, coins, wins, distance, camera, runs, board }) {
  const headline = losers.length === 2 ? "Dead heat" : game.bot ? (losers[0] === 1 ? "You beat the bot" : "The bot moved it") : who(losers[0] === 0 ? 1 : 0) + " moved it";
  const stat = (i) => `
    <div>
      <div class="who" style="color:${COLORS[i]}">${game.bot ? (i ? 'BOT' : 'YOU') : esc(displayName(i))} ${losers.includes(i) ? '<span class="lose">· crashed</span>' : '<span class="win">· survived</span>'}</div>
      <div class="num">${coins[i]} <small>COINS</small></div>
      <small>MATCH WINS: ${wins[i ? 'p2' : 'p1']}</small>
      ${runs?.[i] ? `<div class="runsum small">
        <span>combo <b>${runs[i].bestCombo}</b></span><span><b>${runs[i].jumps}</b> jumps</span><span><b>${runs[i].ducks}</b> ${camera ? 'squats' : 'rolls'}</span>
        ${runs[i].calories != null ? `<span>≈ <b>${runs[i].calories}</b> kcal</span>` : ''}</div>${badgeList(runs[i].badges)}` : ''}
    </div>`;
  showCard(`
    <h2 class="big-h">${headline}</h2>
    <p>Distance: <strong>${distance} m</strong></p>
    <div class="stats versus">${stat(0)}${stat(1)}</div>
    ${game.bot ? "" : `<div class="lb" id="lbbox"><h3>${esc(boardLabel(board || 'duo-keyboard'))}</h3>
      <p class="note">${distance < 50 ? 'Races shorter than 50 m are not rated.' : 'Updating ratings…'}</p></div>`}
    ${camera ? `<p><strong>${game.bot ? "Raise both hands" : "Both players raise both hands"}</strong> to race again</p>${handBars()}` : ''}
    <p class="note">or press <kbd>Space</kbd></p>
    <button class="btn primary" data-action="run">Race again</button>
    ${camera ? '<button class="btn" data-action="recalibrate">Recalibrate</button>' : ''}
    <button class="btn" data-action="resetWins">Reset wins</button>
    <button class="btn" data-action="menu">Change runners</button>
  `);
}

// ---- leaderboards ----
const isMe = (e, me) => [].concat(me || []).some(n => n && e.name.toLowerCase() === n.toLowerCase());
const rows = (top, me) => top.length
  ? `<ol class="lbrows">${top.map((e, i) => `<li class="${isMe(e, me) ? 'me' : ''}">
      <span class="rk">${i + 1}</span><span class="nm">${esc(e.name)}</span><span class="sc">${e.score}</span>
      <span class="dt">${e.races != null ? `${e.wins}–${e.losses}${e.draws ? '–' + e.draws : ''}` : e.distance != null ? e.distance + ' m' : ''}</span></li>`).join('')}</ol>`
  : '<p class="note">No scores yet. Be the first!</p>';

// 2-player results: each player's new rating, change and rank.
export function showDuoBoardResult(res) {
  const box = document.getElementById('lbbox');
  if (!box) return;
  const head = box.querySelector('h3').outerHTML;
  if (res.error) { box.innerHTML = head + offlineNote(res); return; }
  const line = (p, i) => `<span style="color:${COLORS[i]}"><b>${esc(p.name)}</b></span> ${p.rating} <span class="${p.delta >= 0 ? 'up' : 'down'}">(${p.delta >= 0 ? '+' : ''}${p.delta})</span>${p.rank ? ` · #${p.rank}` : ''}`;
  box.innerHTML = head + `<p class="note">Rating: ${res.players.map(line).join(' &nbsp; ')}</p>` + rows(res.top, res.players.map(p => p.name));
}
const offlineNote = (res) => `<p class="note">${esc(res.error || 'Leaderboard offline')}${leaderboard.status === 'offline' ? ' · scores are only saved online on the live site once the leaderboard database is connected.' : ''}</p>`;

// Fill in the results card once the score has been posted.
export function showBoardResult(res, name, extraBadges = []) {
  const box = document.getElementById('lbbox');
  if (!box) return;
  const head = box.querySelector('h3').outerHTML;
  if (res.error) { box.innerHTML = head + offlineNote(res); return; }
  const where = res.rank ? `You're <b>#${res.rank}</b> of ${res.total}${res.improved ? ' · new personal best on this board!' : ` · your best here is ${res.best}`}` : '';
  box.innerHTML = head + `<p class="note">${where}</p>` + rows(res.top, name) + (extraBadges.length ? badgeList(extraBadges) : '');
}

// The leaderboard screen from the menu: Endless / Daily × Camera / Keyboard.
let lbView = { duo: DUO, daily: false, camera: true };
export const lbState = () => lbView;
export function leaderboardScreen(view = lbView) {
  lbView = view;
  const id = boardId({ duo: view.duo, daily: view.daily, camera: view.camera });
  const tab = (label, on, action, data) => `<button class="seg${on ? ' on' : ''}" data-action="${action}" ${data}>${label}</button>`;
  showCard(`
    <h2>Leaderboard</h2>
    <div class="quality">${tab('1 player', !view.duo, 'lbtab', 'data-duo="0"')}${tab('2 players (rating)', view.duo, 'lbtab', 'data-duo="1"')}</div>
    ${view.duo ? '<p class="note">Everyone starts at 1000. Beating a higher-rated player earns more points.</p>' : `<div class="quality">${tab('Endless', !view.daily, 'lbtab', 'data-daily="0"')}${tab(`Daily (${todayUTC()})`, view.daily, 'lbtab', 'data-daily="1"')}</div>`}
    <div class="quality">${tab('🕺 Body (camera)', view.camera, 'lbtab', 'data-camera="1"')}${tab('⌨️ Keyboard', !view.camera, 'lbtab', 'data-camera="0"')}</div>
    <div class="lb" id="lbbox"><h3>${esc(boardLabel(id))}</h3><p class="note">Loading…</p></div>
    <button class="btn" data-action="menu">Back</button>
  `);
  return id;
}
export function fillLeaderboard(id, res) {
  const box = document.getElementById('lbbox');
  if (!box || !box.querySelector('h3')?.textContent.includes(boardLabel(id))) return;
  const head = box.querySelector('h3').outerHTML;
  box.innerHTML = head + (res.error ? offlineNote(res) : rows(res.top, names.map(n => checkName(n).name)) + `<p class="note">${res.total} player${res.total === 1 ? '' : 's'}</p>`);
}
