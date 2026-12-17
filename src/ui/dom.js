// Small helpers for the HTML on top of the 3D view: message cards, toasts, big countdown text, progress bars.
import { clamp, $ } from '../utils.js';

const overlay = $('overlay');

export function showCard(html, kind = '') {
  overlay.innerHTML = `<div class="card ${kind}">${html}</div>`;
  overlay.className = kind;
  document.body.classList.toggle('on-menu', kind === 'menu');
  overlay.style.display = 'flex';
}
export function hideCard() {
  document.body.classList.remove('on-menu');
  overlay.style.display = 'none';
  overlay.innerHTML = '';
}

let toastTimer = 0;
export function toast(msg, ms = 1800) {
  const el = $('toast');
  el.textContent = msg;
  el.style.opacity = 1;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.style.opacity = 0), ms);
}

// Big animated text ("3", "GO!", "WIN!"). which = list of player halves to show it on.
export function bigText(txt, color = '#fff', which = null) {
  const els = [...document.querySelectorAll('.big')];
  for (const [i, el] of els.entries()) {
    if (which && !which.includes(i)) continue;
    el.textContent = txt;
    el.style.color = color;
    el.animate(
      [{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'scale(1)', offset: 0.25 }, { opacity: 0, transform: 'scale(.9)' }],
      { duration: 900, easing: 'ease-out' },
    );
  }
}

export function setBar(id, fraction) {
  const el = $(id);
  if (el) el.style.width = (clamp(fraction, 0, 1) * 100).toFixed(1) + '%';
}
