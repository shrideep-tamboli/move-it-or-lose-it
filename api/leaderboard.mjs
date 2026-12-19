// Online leaderboard: GET /api/leaderboard?board=<id>  and  POST /api/leaderboard
//
// Storage is Upstash Redis (Vercel Marketplace), used through its REST API, so no npm packages are needed.
// Connect a Redis database to this Vercel project and it sets these environment variables:
//   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN   (or KV_REST_API_URL + KV_REST_API_TOKEN)
// Without them every request answers 503 and the game shows "leaderboard offline".
//
// Boards: "endless-camera", "endless-keyboard", "daily-YYYY-MM-DD-camera", "daily-YYYY-MM-DD-keyboard".
// Each board keeps one entry per player name (case-insensitive): their best score.
//   lb:<board>   sorted set   name key → best score
//   lbm:<board>  hash         name key → JSON { name, score, distance, coins, combo, at }

const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const TOP = 10;
const DAILY_DAYS = 10;           // daily boards are deleted after this many days
const POSTS_PER_MINUTE = 20;     // per IP address

const BOARD = /^(endless|daily-(\d{4}-\d{2}-\d{2}))-(camera|keyboard)$/;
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
      return { name: m.name || key, score: Number(flat[i * 2 + 1]), distance: m.distance ?? null, coins: m.coins ?? null, combo: m.combo ?? null };
    }),
  };
}
const safeParse = (s) => { try { return JSON.parse(s); } catch { return null; } };

const dayOffset = (date) => Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(new Date().toISOString().slice(0, 10) + 'T00:00:00Z')) / 864e5);
const int = (v) => (Number.isFinite(Number(v)) ? Math.floor(Number(v)) : NaN);

export async function GET(request) {
  if (!URL_ || !TOKEN) return json({ error: 'Leaderboard is not set up yet' }, 503);
  const board = new URL(request.url).searchParams.get('board') || 'endless-camera';
  if (!BOARD.test(board)) return json({ error: 'Unknown board' }, 400);
  try { return json({ board, ...(await top(board)) }); }
  catch { return json({ error: 'Leaderboard unavailable' }, 502); }
}

export async function POST(request) {
  if (!URL_ || !TOKEN) return json({ error: 'Leaderboard is not set up yet' }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad request' }, 400); }

  const board = String(body.board || '');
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

  const ip = (request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  const minute = Math.floor(Date.now() / 60000);
  const key = name.toLowerCase();
  try {
    const [count, prev] = await redis([
      ['INCR', `rl:${ip}:${minute}`], ['EXPIRE', `rl:${ip}:${minute}`, '120'],
      ['ZSCORE', `lb:${board}`, key],
    ]).then(r => [r[0], r[2]]);
    if (count > POSTS_PER_MINUTE) return json({ error: 'Too many scores, slow down' }, 429);

    const improved = prev == null || score > Number(prev);
    const writes = [];
    if (improved) {
      writes.push(['ZADD', `lb:${board}`, String(score), key]);
      writes.push(['HSET', `lbm:${board}`, key, JSON.stringify({ name, score, distance, coins, combo, at: Date.now() })]);
    }
    if (m[2]) for (const k of [`lb:${board}`, `lbm:${board}`]) writes.push(['EXPIRE', k, String(DAILY_DAYS * 86400)]);
    writes.push(['ZREVRANK', `lb:${board}`, key]);
    const res = await redis(writes);
    const rank = res[res.length - 1];
    return json({ board, name, improved, best: improved ? score : Number(prev), rank: rank == null ? null : rank + 1, ...(await top(board)) });
  } catch {
    return json({ error: 'Leaderboard unavailable' }, 502);
  }
}
