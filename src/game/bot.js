// The bot: a computer-controlled runner for the "race a bot" mode (it takes the P2 slot in duo.html).
//
// It plays by the same rules as a person: it can only change lanes, jump, roll and ride a hoverboard,
// and it uses the same runner actions as the keyboard. Each frame it looks at what is coming up and:
//   - moves out of the way of trains (after a short reaction time),
//   - jumps hurdles and rolls under gates at about the right moment,
//   - drifts towards coins when its lane is clear.
//
// It is also not perfect on purpose. Every obstacle in its lane has a small chance of being "misjudged":
// it jumps too early or too late, forgets to roll, or freezes in front of a train. That chance grows a
// little the further the race goes, so the bot sometimes loses and the race stays fun.
import { JUMP_V, GRAVITY, SUPER_JUMP } from '../config.js';
import { game } from './state.js';
import { course } from './course.js';
import { jump, roll, setLane, useBoard } from './runner.js';
import { store, pick } from '../utils.js';

// react: seconds it takes to start dodging a train it has just noticed.
// miss:  chance of misjudging an obstacle at the start of a race (see missChance).
// jitter: how far off (seconds) its jump and roll timing can be even when it gets them right.
// board: chance it rides a hoverboard to rescue a mistake, if it has one.
export const BOT_LEVELS = {
  easy:   { label: 'Easy',   react: 0.55, miss: 0.10,  jitter: 0.11, board: 0.15 },
  normal: { label: 'Normal', react: 0.38, miss: 0.055, jitter: 0.08, board: 0.35 },
  hard:   { label: 'Hard',   react: 0.25, miss: 0.022, jitter: 0.05, board: 0.6 },
};
export const botSettings = { level: store.get('bodyrush.botLevel', 'normal') };
if (!BOT_LEVELS[botSettings.level]) botSettings.level = 'normal';
export function setBotLevel(level) {
  if (!BOT_LEVELS[level]) return;
  botSettings.level = level;
  store.set('bodyrush.botLevel', level);
}

// Chance of misjudging the next obstacle: rises with distance (doubles by 800 m).
const missChance = (L) => L.miss * (1 + game.d / 800);

// What the bot remembers about the current run.
const brains = new WeakMap();
const brainOf = (r) => {
  let b = brains.get(r);
  if (!b) {
    b = { seen: new WeakMap(), fate: new WeakMap(), done: new WeakSet(), rescued: new WeakSet(), coinAt: 0 };
    brains.set(r, b);
  }
  return b;
};
export const resetBot = (r) => brains.delete(r);

const jitter = (x) => (Math.random() * 2 - 1) * x;

// Called once per frame while racing. now = performance.now() in ms.
export function updateBot(r, now) {
  if (game.state !== 'playing' || r.crashed || r.jetT > 0 || r.ground > 1.5) return;
  const L = BOT_LEVELS[botSettings.level], b = brainOf(r);
  const miss = missChance(L);
  const horizon = L.react + 1.1;          // how many seconds ahead it pays attention
  const lanes = [0, 1, 2].map(() => ({ train: false, low: 0 }));
  const own = [];                          // obstacles in the lane the bot is in

  for (const o of course.obstacles) {
    if (o.type === 'ramp') continue;
    const a = o.s - game.d;                // distance ahead of the bot
    if (a + o.len < -1) continue;          // already passed
    const t = Math.max(0, a) / (game.speed + (o.vel || 0));   // seconds until it arrives
    if (t > horizon) continue;
    if (!b.seen.has(o)) b.seen.set(o, now);
    if (o.type === 'train') lanes[o.lane].train = true; else lanes[o.lane].low++;
    if (o.lane === r.lane) {
      own.push({ o, a, t });
      if (!b.fate.has(o)) {
        // Decide now how this obstacle will go: usually fine, occasionally a mistake.
        const mistake = Math.random() < miss;
        b.fate.set(o, !mistake ? null : o.type === 'train' ? 'freeze' : o.type === 'gate' ? pick(['skip', 'early']) : pick(['skip', 'early', 'late']));
      }
    }
  }

  // ---- trains: change lanes ----
  const train = own.find(x => x.o.type === 'train');
  if (train) {
    const fate = b.fate.get(train.o);
    const noticed = (now - b.seen.get(train.o)) / 1000 >= L.react;
    const panic = fate === 'freeze' && train.t < 0.17;     // a frozen bot wakes up far too late (it can still luck out)
    if ((fate !== 'freeze' && noticed) || panic) setLane(r, bestLane(r, lanes));
  } else if (now - b.coinAt > 700) {
    b.coinAt = now;
    chaseCoins(r, b, lanes, horizon);
  }

  // ---- hurdles and gates: jump / roll at the right moment ----
  const grounded = r.y <= r.ground + 0.01;
  const jumpSpeed = JUMP_V * (r.power.sneakers > 0 ? SUPER_JUMP : 1);
  const apex = jumpSpeed / GRAVITY;       // seconds from take-off to the top of the jump: the best moment to clear a hurdle
  for (const { o, t } of own) {
    if (o.type === 'train' || b.done.has(o)) continue;
    const fate = b.fate.get(o);
    if (fate === 'skip') { b.done.add(o); continue; }
    if (o.type === 'hurdle') {
      const when = fate === 'late' ? 0.04 : fate === 'early' ? 2 * apex + 0.25 : apex + jitter(L.jitter);
      if (t <= when && grounded) { b.done.add(o); jump(r); }
    } else {                               // gate: the roll lasts 0.7 s, so anything from about 0.1 to 0.6 s ahead works
      const when = fate === 'early' ? 1.0 : 0.3 + jitter(L.jitter);
      if (t <= when) { b.done.add(o); roll(r); }
    }
  }

  // ---- a mistake is about to hurt: sometimes a hoverboard saves the day ----
  for (const { o, t } of own) {
    if (!b.fate.get(o) || b.rescued.has(o) || t > 0.45 || r.boards <= 0 || r.power.board > 0) continue;
    b.rescued.add(o);
    if (Math.random() < L.board) useBoard(r);
  }
}

// The lane with the least in the way, leaning towards the one it is already in.
function bestLane(r, lanes) {
  let best = r.lane, bestCost = Infinity;
  for (let l = 0; l < 3; l++) {
    const cost = (lanes[l].train ? 50 : 0) + lanes[l].low + Math.abs(l - r.lane) * 0.3 + (l === 1 ? 0 : 0.05);
    if (cost < bestCost) { best = l; bestCost = cost; }
  }
  return best;
}

// With nothing dangerous right ahead, slide into a clear lane that has more coins in it.
function chaseCoins(r, b, lanes, horizon) {
  const counts = [0, 0, 0];
  for (const c of course.coins) {
    const a = c.s - game.d;
    if (c.taken[r.i] || a < 2 || a > 26 || c.y > 2.2) continue;
    counts[c.lane]++;
  }
  const clear = (l) => !lanes[l].train && lanes[l].low === 0;
  let target = r.lane;
  for (let l = 0; l < 3; l++) if (clear(l) && counts[l] > counts[target] + 1 && Math.abs(l - r.lane) <= 1) target = l;
  if (target !== r.lane) setLane(r, target);
  else if (!counts[r.lane] && r.lane !== 1 && clear(1) && !counts[1]) setLane(r, 1);   // nothing to collect: drift back to the middle
}

