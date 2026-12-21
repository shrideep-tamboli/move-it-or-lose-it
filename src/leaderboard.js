// Talks to the online leaderboard (api/leaderboard.mjs). Every call fails soft: if the server or the
// database isn't available (e.g. playing from a local web server), the game carries on without it.
const API = 'api/leaderboard';
export const leaderboard = { status: 'unknown' };   // 'online' | 'offline' | 'unknown'

export const todayUTC = () => new Date().toISOString().slice(0, 10);
export const boardId = ({ duo, daily, camera, date = todayUTC() }) => `${duo ? 'duo' : daily ? 'daily-' + date : 'endless'}-${camera ? 'camera' : 'keyboard'}`;
// Solo boards: "endless-…" holds everyone's best run ever, "daily-<date>-…" the best runs of that UTC day.
export const boardLabel = (id) => {
  const d = /^duo-(camera|keyboard)$/.exec(id);
  if (d) return `2 players · ${d[1] === 'camera' ? 'Body (camera)' : 'Keyboard'}`;
  const m = /^(endless|daily-(.+))-(camera|keyboard)$/.exec(id) || [];
  const when = !m[2] ? 'All time' : m[2] === todayUTC() ? `Today (${m[2]})` : m[2];
  return `${when} · ${m[3] === 'camera' ? 'Body (camera)' : 'Keyboard'}`;
};

async function call(method, query, body) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const res = await fetch(API + (query || ''), {
      method, signal: ctl.signal,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 404 || res.status === 503 || res.status >= 500) { leaderboard.status = 'offline'; return { error: data.error || 'Leaderboard offline' }; }
    leaderboard.status = 'online';
    return res.ok ? data : { error: data.error || 'Could not save the score' };
  } catch {
    leaderboard.status = 'offline';
    return { error: 'Leaderboard offline' };
  } finally { clearTimeout(timer); }
}

export const fetchBoard = (board) => call('GET', '?board=' + encodeURIComponent(board));
export const submitScore = (entry) => call('POST', '', entry);
