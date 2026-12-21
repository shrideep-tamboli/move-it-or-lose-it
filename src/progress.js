// Players' names, achievement badges (saved per name in this browser) and the workout estimate.
import { store } from './utils.js';
import { PLAYER_COUNT } from './config.js';

// ---- names ----
// Same rules as the online leaderboard (api/leaderboard.mjs): 1–14 letters, numbers, spaces, . _ ' -
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,13}$/u;
const BLOCKED = ['fuck', 'fuk', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'asshole', 'bastard', 'slut', 'whore',
  'nigg', 'nigga', 'fag', 'rape', 'porn', 'sex', 'nazi', 'hitler', 'penis', 'vagina', 'boob', 'tits', 'wank', 'twat',
  'piss', 'retard', 'kys', 'cum', 'anal', 'dildo', 'horny', 'milf', 'jizz'];

// Returns { name } if the name is usable, or { error } explaining why not.
export function checkName(raw) {
  const name = String(raw ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (!name) return { error: 'Type your name first' };
  if (name.length > 14) return { error: 'Names can be up to 14 characters' };
  if (!NAME.test(name)) return { error: 'Use letters, numbers, spaces, . _ \' or -' };
  const flat = name.toLowerCase().replace(/[0@]/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[4]/g, 'a')
    .replace(/[5$]/g, 's').replace(/7/g, 't').replace(/[^a-z]/g, '');
  if (BLOCKED.some(w => flat.includes(w))) return { error: 'Please choose a different name' };
  return { name };
}

export const names = store.get('mioli.names', ['', '']).slice(0, 2);
while (names.length < 2) names.push('');
export function setName(i, value) { names[i] = value; store.set('mioli.names', names); }
export const displayName = (i) => names[i]?.trim() || (PLAYER_COUNT === 2 ? `P${i + 1}` : 'You');

// ---- achievements ----
export const BADGES = [
  { id: 'first',    icon: '🏁', name: 'First run',          hint: 'Finish a run' },
  { id: 'd500',     icon: '🥉', name: 'Half a kilometre',   hint: 'Run 500 m' },
  { id: 'd1000',    icon: '🥈', name: '1 km club',          hint: 'Run 1,000 m' },
  { id: 'd2000',    icon: '🥇', name: 'Long hauler',        hint: 'Run 2,000 m' },
  { id: 'coins100', icon: '🪙', name: 'Coin magnet',        hint: '100 coins in one run' },
  { id: 'combo10',  icon: '🔥', name: 'On fire',            hint: '10-dodge combo' },
  { id: 'combo25',  icon: '⚡', name: 'Untouchable',        hint: '25-dodge combo' },
  { id: 'saved',    icon: '🛹', name: 'Saved by the board', hint: 'A hoverboard takes a hit for you' },
  { id: 'roof',     icon: '🚆', name: 'Rooftop runner',     hint: 'Run 150 m on train roofs in one run' },
  { id: 'daily',    icon: '📅', name: "Today's top 10",     hint: "Make today's top 10" },
  { id: 'workout',  icon: '💪', name: 'Workout',            hint: '40 jumps and squats in one camera run' },
  { id: 'board',    icon: '🏆', name: 'On the board',       hint: 'Make the online top 10' },
];
const saved = store.get('mioli.badges', {});
const key = (name) => String(name || '').trim().toLowerCase();
export const badgesOf = (name) => saved[key(name)] || [];

// Award any badges this run earned. Returns the newly earned ones.
export function awardBadges(name, run) {
  const have = new Set(badgesOf(name));
  const earned = [];
  const check = (id, ok) => { if (ok && !have.has(id)) { have.add(id); earned.push(BADGES.find(b => b.id === id)); } };
  check('first', true);
  check('d500', run.distance >= 500);
  check('d1000', run.distance >= 1000);
  check('d2000', run.distance >= 2000);
  check('coins100', run.coins >= 100);
  check('combo10', run.bestCombo >= 10);
  check('combo25', run.bestCombo >= 25);
  check('saved', run.saves > 0);
  check('roof', run.roofDistance >= 150);
  check('daily', run.todayRank != null && run.todayRank <= 10);
  check('workout', run.camera && run.jumps + run.ducks >= 40);
  check('board', run.rank != null && run.rank <= 10);
  if (earned.length && key(name)) { saved[key(name)] = [...have]; store.set('mioli.badges', saved); }
  return earned;
}

// ---- workout ----
// A rough estimate for vigorous exergaming: a base rate for being on your feet and moving, plus a
// little for each jump, squat and side-step. Assumes an average 60 kg player; real burn varies a lot.
export function calories(stats, seconds) {
  return Math.round(seconds / 60 * 4 + stats.jumps * 0.3 + stats.ducks * 0.35 + stats.steps * 0.15);
}
