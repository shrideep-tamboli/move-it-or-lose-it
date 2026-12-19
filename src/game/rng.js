// Random numbers for building the course. Normally plain Math.random; for the daily challenge the
// sequence is seeded from the date, so everyone gets exactly the same obstacles, coins and power-ups.
let seeded = null;

// mulberry32: a tiny, good-enough seeded generator.
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s) => [...String(s)].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;

export function seedCourse(text) { seeded = text == null ? null : mulberry32(hash(text)); }
export const crandom = () => (seeded ? seeded() : Math.random());
export const crand = (a, b) => a + crandom() * (b - a);
export const cpick = (arr) => arr[(crandom() * arr.length) | 0];
export const cshuffle = (arr) => arr.map(v => [crandom(), v]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
