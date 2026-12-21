// Random numbers for building the course. Every course module draws through these helpers, so the
// source can be swapped in one place (for example a seeded generator, to replay the same course).
export const crandom = () => Math.random();
export const crand = (a, b) => a + crandom() * (b - a);
export const cpick = (arr) => arr[(crandom() * arr.length) | 0];
export const cshuffle = (arr) => arr.map(v => [crandom(), v]).sort((a, b) => a[0] - b[0]).map(e => e[1]);
