// The heads-up display: score/coins/distance numbers and the action "chips" under each player.
import { PLAYER_COUNT } from '../config.js';
import { game } from '../game/state.js';
import { runners } from '../game/runner.js';
import { records, comboMultiplier } from '../game/game.js';
import { displayName } from '../progress.js';
import { people, others, pick } from '../vision/tracking.js';
import { POWERUPS, BOARD_STASH } from '../config.js';
import { assets } from '../world/assets.js';
import { $ } from '../utils.js';

function setText2(el, value) { if (el.textContent !== String(value)) el.textContent = value; }
function setText(id, value) {
  const el = $(id);
  if (el && el.textContent !== String(value)) el.textContent = value;
}

// Active power-ups: an icon with a draining bar for each.
function updatePowers(r) {
  const box = $('powers' + r.i);
  if (!box) return;
  const active = Object.keys(POWERUPS).filter(k => r.power[k] > 0 && !r.crashed);
  // Hoverboards carried for later: shown while racing, with how to ride one.
  const racing = game.state === 'countdown' || game.state === 'playing';
  const stash = racing && !r.crashed ? r.boards : -1;
  const key = active.join(',') + '|' + stash;
  if (box.dataset.key !== key) {
    box.dataset.key = key;
    const hint = game.mode === 'camera' ? 'raise a hand' : (r.i && PLAYER_COUNT === 2 ? 'press Shift' : 'press E');
    box.innerHTML = (stash >= 0 ? `<div class="pw stash${stash ? '' : ' empty'}"><img src="${assets.icons.board || ''}" alt=""><div><small>Hoverboards ×${stash}</small><em>${stash ? hint + ' to ride' : 'next one every ' + BOARD_STASH.every + ' m'}</em></div></div>` : '') +
      active.map(k => `<div class="pw" data-k="${k}"><img src="${assets.icons[k] || ''}" alt=""><div><small>${POWERUPS[k].label}</small><div class="pwbar"><i></i></div></div></div>`).join('');
  }
  for (const el of box.children) {
    const k = el.dataset.k;
    if (!k) continue;
    el.querySelector('i').style.width = (100 * r.power[k] / POWERUPS[k].time).toFixed(1) + '%';
    el.classList.toggle('ending', r.power[k] < 2);
  }
}

// Camera setup screens in 2-player mode bring the preview to the front (it would sit behind the card).
const SETUP = ['calibrating', 'ready', 'lost'];

export function updateHud() {
  document.body.classList.toggle('cam-setup', game.mode === 'camera' && SETUP.includes(game.state));
  for (const r of runners) updatePowers(r);
  setText('score', game.score);
  setText('best', Math.max(records.best, game.score));
  setText('distV', Math.floor(game.d));
  setText('ai-level', game.ai.label);
  for (const r of runners) {
    setText('coins' + r.i, r.coins);
    // Combo: the multiplier and the current dodge streak, e.g. "×2 · 7".
    const m = comboMultiplier(r);
    setText('combo' + r.i, `×${m} · ${r.combo}`);
    $('combobox' + r.i)?.classList.toggle('hot', m > 1);
  }
  if (PLAYER_COUNT === 2) for (const r of runners) { const b = document.querySelector(`.phud.p${r.i + 1} .badge`); if (b) { setText2(b, displayName(r.i)); b.classList.toggle('named', displayName(r.i).length > 2); } }
}

// Light up L / MID / R, JUMP and DUCK so players can see what the camera thinks they're doing.
export function updateChips(now) {
  for (const p of people) {
    const box = $('chips' + p.i);
    if (!box) continue;
    const tracking = p.base && p.present;
    for (const chip of box.children) {
      const k = chip.dataset.chip;
      const on = tracking && (k === 'jump' ? now < p.jumpFlashUntil : k === 'duck' ? p.duck : k === 'board' ? now < (p.boardFlashUntil || 0) : Number(k) === p.lane);
      chip.classList.toggle('on', !!on);
      chip.classList.toggle('gone', game.mode === 'camera' && !!p.base && !p.present);
    }
  }
  const tag = $('camtag');
  if (!tag) return;
  if (PLAYER_COUNT === 2) {   // "Click P1" / "Click P2": who the next click in the preview will lock on to
    let hint = $('pickhint');
    if (!hint) { hint = document.createElement('div'); hint.id = 'pickhint'; tag.parentNode.append(hint); }
    const label = `Click ${pick.next ? 'P2' : 'P1'} to lock`;
    if (hint.textContent !== label) { hint.textContent = label; hint.className = pick.next ? 'p2' : 'p1'; }
  }
  const ignored = others.length ? ` · ${others.length} other${others.length > 1 ? 's' : ''} ignored` : '';
  if (people.length === 2) tag.textContent = `${people.filter(p => p.present).length} of 2 players detected${ignored}`;
  else tag.textContent = (!people[0].present ? (people[0].base ? 'waiting for you' : 'no person detected') : people[0].base ? 'locked on you' : 'calibrating') + ignored;
}
