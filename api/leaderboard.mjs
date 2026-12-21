// Online leaderboard: GET /api/leaderboard?board=<id>  and  POST /api/leaderboard
//
// Storage is Upstash Redis (Vercel Marketplace), used through its REST API, so no npm packages are needed.
// Connect a Redis database to this Vercel project and it sets these environment variables:
//   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN   (or KV_REST_API_URL + KV_REST_API_TOKEN)
// Without them every request answers 503 and the game shows "leaderboard offline".
//
// Solo boards: "endless-camera", "endless-keyboard" (all time) and "daily-YYYY-MM-DD-camera", "daily-YYYY-MM-DD-keyboard"
// (one UTC day). Each keeps one entry per player name (case-insensitive): their best score. A run posted to an
// endless board is also filed on today's daily board, so "today" ranks the best runs played today.
//   lb:<board>   sorted set   name key → best score
//   lbm:<board>  hash         name key → JSON { name, score, distance, coins, combo, at }
// 2-player boards: "duo-camera", "duo-keyboard". Each player has an Elo rating (starts at 1000) that
// moves after every race: beating a stronger player earns more than beating a weaker one.
//   lb:<board>   sorted set   name key → rating
//   lbm:<board>  hash         name key → JSON { name, rating, wins, losses, draws, races, at }

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const TOP = 10;
const DAILY_DAYS = 10;           // daily boards are deleted after this many days
const POSTS_PER_MINUTE = 20;     // per IP address

const BOARD = /^(endless|daily-(\d{4}-\d{2}-\d{2}))-(camera|keyboard)$/;
const DUO_BOARD = /^duo-(camera|keyboard)$/;
const START_RATING = 1000;
const MIN_RACE = 50;            // metres: shorter races don't change ratings
const PAIR_RACES_PER_DAY = 10;  // rated races per pair of names per day
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,13}$/u;
// Names containing these (after undoing common letter swaps) are refused.
const BLOCKED = ['fuck', 'fuk', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'asshole', 'bastard', 'slut', 'whore',
  'nigg', 'nigga', 'fag', 'rape', 'porn', 'sex', 'nazi', 'hitler', 'penis', 'vagina', 'boob', 'tits', 'wank', 'twat',
  'piss', 'retard', 'kys', 'cum', 'anal', 'dildo', 'horny', 'milf', 'jizz'];

export function cleanName(raw) {
  const name = String(raw ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim();
  if (!NAME.test(name)) return null;
  const flat = name.toLowerCase().replace(/[0@]/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[4]/g, 'a')
    .replace(/[5$]/g, 's').replace(/7/g, 't').replace(/[^a-z]/g, '');
  if (BLOCKED.some(w => flat.includes(w))) return null;
  return name;
}

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

async function redis(commands) {
  const res = await fetch(`${URL_}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`redis ${res.status}`);
  return (await res.json()).map(r => { if (r.error) throw new Error(r.error); return r.result; });
}

async function top(board) {
  const [flat, total] = await redis([['ZREVRANGE', `lb:${board}`, '0', String(TOP - 1), 'WITHSCORES'], ['ZCARD', `lb:${board}`]]);
  const keys = flat.filter((_, i) => i % 2 === 0);
  if (!keys.length) return { top: [], total: 0 };
  const [metas] = await redis([['HMGET', `lbm:${board}`, ...keys]]);
  return {
    total,
    top: keys.map((key, i) => {
      const m = safeParse(metas[i]) || {};
      return { name: m.name || key, score: Number(flat[i * 2 + 1]), distance: m.distance ?? null, coins: m.coins ?? null, combo: m.combo ?? null,
        ...(m.races != null ? { wins: m.wins, losses: m.losses, draws: m.draws, races: m.races } : {}) };
    }),
  };
}
const safeParse = (s) => { try { return JSON.parse(s); } catch { return null; } };

const dayOffset = (date) => Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(new Date().toISOString().slice(0, 10) + 'T00:00:00Z')) / 864e5);
const int = (v) => (Number.isFinite(Number(v)) ? Math.floor(Number(v)) : NaN);

export async function GET(request) {
  if (!URL_ || !TOKEN) return json({ error: 'Leaderboard is not set up yet' }, 503);
  const board = new URL(request.url).searchParams.get('board') || 'endless-camera';
  if (!BOARD.test(board) && !DUO_BOARD.test(board)) return json({ error: 'Unknown board' }, 400);
  try { return json({ board, ...(await top(board)) }); }
  catch { return json({ error: 'Leaderboard unavailable' }, 502); }
}

export async function POST(request) {
  if (!URL_ || !TOKEN) return json({ error: 'Leaderboard is not set up yet' }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad request' }, 400); }

  const board = String(body.board || '');
  if (DUO_BOARD.test(board)) return postDuo(request, body, board);
  const m = BOARD.exec(board);
  if (!m) return json({ error: 'Unknown board' }, 400);
  if (m[2] && Math.abs(dayOffset(m[2])) > 1) return json({ error: 'That daily challenge is closed' }, 400);
  const name = cleanName(body.name);
  if (!name) return json({ error: 'Please choose a different name' }, 400);

  // Sanity checks: a run can't cover more ground than top speed allows, or earn more than its distance can.
  const score = int(body.score), distance = int(body.distance), coins = int(body.coins), seconds = int(body.seconds), combo = int(body.combo ?? 0);
  const sane = [score, distance, coins, seconds, combo].every(Number.isFinite) &&
    score >= 0 && distance >= 0 && coins >= 0 && seconds >= 1 && combo >= 0 &&
    distance <= 200000 && distance <= seconds * 27 + 60 &&
    coins <= distance * 1.2 + 60 && combo <= distance / 4 + 5 &&
    score <= distance * 10 + coins * 10 + 1000;
  if (!sane) return json({ error: 'Score rejected' }, 400);

  const key = name.toLowerCase(), entry = { name, score, distance, coins, combo, at: Date.now() };
  try {
    if (await limited(request)) return json({ error: 'Too many scores, slow down' }, 429);
    const result = await saveBest(board, key, entry, !!m[2]);
    const today = m[1] === 'endless' ? await saveBest(`daily-${new Date().toISOString().slice(0, 10)}-${m[3]}`, key, entry, true) : null;
    return json({ board, name, ...result, today, ...(await top(board)) });
  } catch {
    return json({ error: 'Leaderboard unavailable' }, 502);
  }
}

// Keep a player's best score on a board. Returns whether this run improved it, the best, and the rank.
async function saveBest(board, key, entry, expires) {
  const [prev] = await redis([['ZSCORE', `lb:${board}`, key]]);
  const improved = prev == null || entry.score > Number(prev);
  const writes = [];
  if (improved) {
    writes.push(['ZADD', `lb:${board}`, String(entry.score), key]);
    writes.push(['HSET', `lbm:${board}`, key, JSON.stringify(entry)]);
  }
  if (expires) for (const k of [`lb:${board}`, `lbm:${board}`]) writes.push(['EXPIRE', k, String(DAILY_DAYS * 86400)]);
  writes.push(['ZREVRANK', `lb:${board}`, key], ['ZCARD', `lb:${board}`]);
  const [rank, total] = (await redis(writes)).slice(-2);
  return { improved, best: improved ? entry.score : Number(prev), rank: rank == null ? null : rank + 1, total };
}

// Per-IP rate limit shared by solo and 2-player posts.
async function limited(request) {
  const ip = (request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  const minute = Math.floor(Date.now() / 60000);
  const [count] = await redis([['INCR', `rl:${ip}:${minute}`], ['EXPIRE', `rl:${ip}:${minute}`, '120']]);
  return count > POSTS_PER_MINUTE;
}

// ---- 2-player races: Elo ratings ----
// body: { board, players: [name1, name2], winner: 0 | 1 | -1 (draw), distance, seconds }
async function postDuo(request, body, board) {
  const names = (Array.isArray(body.players) ? body.players : []).map(cleanName);
  if (names.length !== 2 || names.some(n => !n)) return json({ error: 'Please choose different names' }, 400);
  const keys = names.map(n => n.toLowerCase());
  if (keys[0] === keys[1]) return json({ error: 'The two players need different names' }, 400);
  const winner = int(body.winner), distance = int(body.distance), seconds = int(body.seconds);
  if (![-1, 0, 1].includes(winner) || !Number.isFinite(distance) || !Number.isFinite(seconds) ||
      seconds < 1 || distance < 0 || distance > 200000 || distance > seconds * 27 + 60) return json({ error: 'Race rejected' }, 400);
  if (distance < MIN_RACE) return json({ error: `Races shorter than ${MIN_RACE} m don't count` }, 400);

  try {
    if (await limited(request)) return json({ error: 'Too many races, slow down' }, 429);
    const day = new Date().toISOString().slice(0, 10);
    const pairKey = `pair:${board}:${[...keys].sort().join('|')}:${day}`;
    const [pairCount, , metas] = await redis([['INCR', pairKey], ['EXPIRE', pairKey, '172800'], ['HMGET', `lbm:${board}`, ...keys]]);
    if (pairCount > PAIR_RACES_PER_DAY) return json({ error: `You two have played ${PAIR_RACES_PER_DAY} rated races today; play on, but ratings resume tomorrow` }, 429);

    const old = keys.map((k, i) => ({ name: names[i], rating: START_RATING, wins: 0, losses: 0, draws: 0, races: 0, ...(safeParse(metas[i]) || {}) }));
    const expect0 = 1 / (1 + 10 ** ((old[1].rating - old[0].rating) / 400));
    const score0 = winner === -1 ? 0.5 : winner === 0 ? 1 : 0;
    const results = old.map((p, i) => {
      const k = p.races < 10 ? 40 : 24;                          // new players settle faster
      const expected = i === 0 ? expect0 : 1 - expect0, scored = i === 0 ? score0 : 1 - score0;
      const delta = Math.round(k * (scored - expected));
      return {
        name: names[i], rating: p.rating + delta, delta,
        wins: p.wins + (scored === 1 ? 1 : 0), losses: p.losses + (scored === 0 ? 1 : 0), draws: p.draws + (scored === 0.5 ? 1 : 0),
        races: p.races + 1, at: Date.now(),
      };
    });
    const writes = [];
    results.forEach((r, i) => {
      writes.push(['ZADD', `lb:${board}`, String(r.rating), keys[i]]);
      writes.push(['HSET', `lbm:${board}`, keys[i], JSON.stringify({ name: r.name, rating: r.rating, wins: r.wins, losses: r.losses, draws: r.draws, races: r.races, at: r.at })]);
    });
    writes.push(['ZREVRANK', `lb:${board}`, keys[0]], ['ZREVRANK', `lb:${board}`, keys[1]]);
    const res = await redis(writes);
    const ranks = res.slice(-2).map(r => (r == null ? null : r + 1));
    return json({ board, players: results.map((r, i) => ({ ...r, rank: ranks[i] })), ...(await top(board)) });
  } catch {
    return json({ error: 'Leaderboard unavailable' }, 502);
  }
}
