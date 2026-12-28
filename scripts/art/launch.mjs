// The Work model, drawn for its real size: a rocket about to launch and a few students looking up at it. Run: node scripts/art/launch.mjs, or add quick for two stills
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';


const W = 640, H = 330, OX = 0, OY = 257; // OY: rows above the world origin
const rad = a => a * Math.PI / 180, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
// Same values are asked for constantly, so remember them; a clash just recomputes.
const MEMO = new Float64Array(1 << 20).fill(NaN);
const hash = (a, b = 0, c = 0) => { const k = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c * 8, 83492791)) >>> 14 << 2; if (MEMO[k] === a && MEMO[k + 1] === b && MEMO[k + 2] === c) return MEMO[k + 3]; const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453, v = s - Math.floor(s); MEMO[k] = a; MEMO[k + 1] = b; MEMO[k + 2] = c; return MEMO[k + 3] = v; };
const vn = (x, y, s = 0, wrap = 0) => { const i = Math.floor(x), j0 = Math.floor(y), j = wrap ? (j0 % wrap + wrap) % wrap : j0, j1 = wrap ? (j + 1) % wrap : j + 1, f = x - i, g = y - j0, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j1, s) * (1 - u) + hash(i + 1, j1, s) * u) * v; };
const mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
// Where each moving part is in its loop. All zero is the still.
const REST = { steam: 0, kids: 0, palm: 0, glint: 0 }; let A = REST;
const breeze = (p, s) => Math.sin(p * Math.PI + s) - Math.sin(s); // zero at rest, so the first pose is the still
const fbm = (x, y, s = 0) => vn(x, y, s) * .6 + vn(x * 2.1, y * 2.1, s + 5) * .28 + vn(x * 4.3, y * 4.3, s + 9) * .12;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16), bay = (x, y) => BAYER[(y & 3) << 2 | (x & 3)];

// Camera: a raised, fixed view looking upstream. X runs along the barrage, Z towards us.
const yaw = rad(13), pit = rad(28), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
const R = [cy, 0, sy], U = [sy * sp, cp, -cy * sp], D = [sy * cp, -sp, -cy * cp], SUN = norm([.4, .6, .74]);
const project = p => [dot(p, R) + W / 2 + OX, OY - dot(p, U), dot(p, D)];

// ---------- materials: 0..2 cool shade, 3..5 warm light ----------
const RAMP = {
  pier: ['#39374c', '#524c5e', '#71656a', '#a68d73', '#c8ae8c', '#e4d0ab'], deck: ['#4a4e63', '#676b7e', '#898b98', '#c1b8a6', '#ddd5c1', '#f4eedd'],
  road: ['#3b4052', '#4b5063', '#5f6475', '#8a867f', '#9d988d', '#b6b09f'], gate: ['#1f2f47', '#2b435e', '#3b5b76', '#5b8190', '#7fa2a5', '#adc5bb'],
  rust: ['#38283c', '#533447', '#764349', '#a65b41', '#cb7f4f', '#e8ac72'], steel: ['#252a40', '#353c55', '#4a536c', '#6e7785', '#969b9e', '#c3c2b6'],
  pale: ['#555e80', '#737d9c', '#97a1b8', '#d0cec4', '#e8e4d5', '#fbf7ea'], red: ['#54253f', '#762d42', '#9c3c43', '#c95641', '#e07a54', '#f0a67a'],
  roof: ['#2f4259', '#405b76', '#587a8e', '#7b9fa1', '#a1bcb1', '#cbd9c5'], leaf: ['#15303d', '#1f4546', '#2d5c4b', '#558546', '#7ba34f', '#adc068'],
  leafB: ['#193741', '#274f4a', '#386750', '#6b8f49', '#92aa53', '#bdc66e'], grass: ['#28484a', '#355b50', '#476f51', '#7d9a55', '#97ad5d', '#b9c274'],
  soil: ['#3f2c3c', '#573a45', '#75504f', '#9b6f58', '#b98d69', '#d6b48a'], sea: ['#143a57', '#1b4f6d', '#276681', '#378095', '#559ba7', '#8cc0bd'],
  sand: ['#8a819c', '#a797a4', '#c4b0a4', '#e4cc9c', '#f1ddb0', '#fbeecb'], wet: ['#6b6b88', '#847f93', '#a0958f', '#bda683', '#cfb990', '#dcc9a2'],
  stone: ['#46475c', '#605d6d', '#80757a', '#ae9b80', '#cab897', '#e2d3b1'], blue: ['#1c3c74', '#234f95', '#2e66b0', '#4886cb', '#76acdf', '#add1ee'],
  cream: ['#7b7390', '#9a8f9f', '#b9aba9', '#ead9ae', '#f5e8c6', '#fdf6e0'], glass: ['#1d2c44', '#273c57', '#38546f', '#5f8796', '#93b7b8', '#d8ebe0'],
  yellow: ['#6d4c44', '#94663f', '#bc8638', '#e5aa3d', '#f3c763', '#fbe297'], ink: ['#1b1d30', '#25273c', '#32354b', '#474a5b', '#62646d', '#84847f'],
  water: ['#174462', '#1e5673', '#296a85', '#3b8195', '#5b9da7', '#88bbba', '#b8d8cf', '#e2f0e4'], foam: ['#7c9fbb', '#a0bfd1', '#c4dbe2', '#e6f2ee', '#f6fbf6', '#ffffff'],
  ghat: ['#5a5468', '#756c7a', '#958a8c', '#c9b79a', '#e3d3b2', '#f5e9cc'],
  trim: ['#1d3f3c', '#28554b', '#34705c', '#4a9272', '#74b38c', '#a9d3ae'], saff: ['#7a4030', '#a15530', '#c46a32', '#e68a3e', '#f4a95c', '#fccb8c'], sheet: ['#6a6468', '#877d78', '#a2968a', '#c3b18f', '#d6c6a3', '#e6d9b8'], violet: ['#33305c', '#453f7c', '#5b539c', '#7a70bd', '#a39ad6', '#cfc8ec'],
  hill: ['#a9bcc4', '#b4c5ca', '#bfced0', '#c9d6d4', '#d3ddd9', '#dde4df'], wood: ['#38262f', '#523438', '#724840', '#9a6749', '#bd8a5c', '#dcb380'], mat: ['#5f4a4d', '#80644f', '#a58454', '#cfa961', '#e4c47f', '#f3dca4'],
};
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
for (const k in RAMP) RAMP[k] = RAMP[k].map(rgb);
const moonlit = (c, k = 1) => [c[0] * .19 * k + 7, c[1] * .245 * k + 9, c[2] * .36 * k + 17], lamplit = (c, k) => [c[0] * k * 1.02 + 16, c[1] * k * .68 + 8, c[2] * k * .36 + 8];

// ---------- primitives ----------
let stood = true; // whether the rocket is on the pad
const prims = [], box = (x0, y0, z0, x1, y1, z1, m, o = {}) => prims.push({ t: 0, c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], m, ...o });
const cyl = (x, y, z, r0, r1, h, m, o = {}) => prims.push({ t: 1, c: [x, y, z], r0, r1, H: h, m, ...o }), ell = (x, y, z, a, b, c, m, o = {}) => prims.push({ t: 2, c: [x, y, z], r: [a, b, c], m, ...o });
// A beam between two points, square in section.
const beam = (a, b, w, m, o = {}) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), x = norm(d), z = norm(Math.abs(x[1]) > .99 ? [1, 0, 0] : [-x[2], 0, x[0]]), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; prims.push({ t: 0, c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], h: [L / 2, w / 2, w / 2], M: [x, y, z], m, ...o }); };

function hit(p, o, d) {
  let q = [o[0] - p.c[0], o[1] - p.c[1], o[2] - p.c[2]], e = d;
  if (p.t === 0) {
    if (p.M) { q = p.M.map(a => dot(a, q)); e = p.M.map(a => dot(a, d)); }
    let t0 = -1e9, t1 = 1e9, ax = 0;
    for (let i = 0; i < 3; i++) { if (Math.abs(e[i]) < 1e-9) { if (Math.abs(q[i]) > p.h[i]) return null; continue; } const a = (-p.h[i] - q[i]) / e[i], b = (p.h[i] - q[i]) / e[i], lo = Math.min(a, b), hi = Math.max(a, b); if (lo > t0) { t0 = lo; ax = i; } if (hi < t1) t1 = hi; }
    if (t0 > t1 || t0 < 1e-3) return null;
    let n = [0, 0, 0]; n[ax] = -Math.sign(e[ax]); if (p.M) n = [0, 1, 2].map(i => p.M[ax][i] * n[ax]);
    return [t0, n];
  }
  if (p.t === 1) {
    const k = (p.r1 - p.r0) / p.H, r = p.r0 + k * q[1], A = e[0] ** 2 + e[2] ** 2 - (k * e[1]) ** 2, B = q[0] * e[0] + q[2] * e[2] - k * e[1] * r, C = q[0] ** 2 + q[2] ** 2 - r * r, S = B * B - A * C; let best = null;
    if (S >= 0) { const t = (-B - Math.sqrt(S)) / A, y = q[1] + t * e[1]; if (t > 1e-3 && y >= 0 && y <= p.H) best = [t, norm([q[0] + t * e[0], -k * (p.r0 + k * y), q[2] + t * e[2]])]; }
    const t = (p.H - q[1]) / e[1]; if (t > 1e-3 && (!best || t < best[0]) && (q[0] + t * e[0]) ** 2 + (q[2] + t * e[2]) ** 2 <= p.r1 ** 2) best = [t, [0, 1, 0]];
    return best;
  }
  const a = q.map((v, i) => v / p.r[i]), b = e.map((v, i) => v / p.r[i]), A = dot(b, b), B = dot(a, b), S = B * B - A * (dot(a, a) - 1); if (S < 0) return null;
  const t = (-B - Math.sqrt(S)) / A; return t > 1e-3 ? [t, norm(a.map((v, i) => (v + t * b[i]) / p.r[i]))] : null;
}
// Rays in one direction share a flat bin grid, which keeps this quick.
function caster(d) {
  const a = norm(Math.abs(d[1]) > .99 ? [1, 0, 0] : [d[2], 0, -d[0]]), b = [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]], bins = new Map(), S = 10, key = (i, j) => i * 4096 + j;
  for (const p of prims) { if (p.who && !stood) continue; const c = p.t === 1 ? [p.c[0], p.c[1] + p.H / 2, p.c[2]] : p.c, r = p.t === 0 ? Math.hypot(...p.h) : p.t === 1 ? Math.hypot(Math.max(p.r0, p.r1), p.H / 2) : Math.max(...p.r), u = dot(c, a), v = dot(c, b); for (let i = Math.floor((u - r) / S); i <= (u + r) / S; i++) for (let j = Math.floor((v - r) / S); j <= (v + r) / S; j++) { const k = key(i, j); bins.has(k) || bins.set(k, []); bins.get(k).push(p); } }
  return (o, any) => { let best = null; for (const p of bins.get(key(Math.floor(dot(o, a) / S), Math.floor(dot(o, b) / S))) || []) { const h = hit(p, o, d); if (h && (!best || h[0] < best[0])) { best = [h[0], h[1], p]; if (any) return best; } } return best; };
}

function tree(x, y, z, s, seed) { cyl(x, y, z, 1.3 * s, 1 * s, 6 * s, 'wood'); const n = 6 + Math.floor(hash(seed, 1) * 4); for (let i = 0; i < n; i++) { const a = hash(seed, i, 2) * 6.28, d = hash(seed, i, 3) * 5 * s, r = (3.4 + hash(seed, i, 4) * 2.8) * s; ell(x + Math.cos(a) * d, y + (6 + hash(seed, i, 5) * 6) * s, z + Math.sin(a) * d * .8, r * 1.15, r * .86, r, hash(seed, 9) > .5 ? 'leafB' : 'leaf', { leafy: seed }); } }

// ---------- the place: a green headland with a launch pad, the sea on its right ----------
const G = 14, PAD = [8, -14], CUT = [-104, 104, -66, 84], FLOOR = -26, DUCT = 11,
  ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const shore = z => mix(104, 48, ss(-78, 34, z)) + (fbm(z * .04, 3) - .5) * 12;
function ground(x, z) {
  const d = shore(z) - x + (fbm(x * .06, z * .06, 4) - .5) * 5; let h = d > 0 ? G * ss(-4, 15, d) : Math.max(-19 + fbm(x * .05, z * .05, 6) * 4, G * ss(-4, 15, 0) + d * 1.1), m = d > 13 ? 'grass' : 'sand';
  // The flame trench runs from under the rocket out to the sea.
  const side = Math.abs(z - PAD[1]); if (x > PAD[0] && side < DUCT + 3 && h > 1) { if (side > DUCT) return [Math.max(h, G * .75) + .8, 'kerb']; return [Math.min(h, mix(5, .6, ss(PAD[0], 70, x))), 'duct']; }
  return [h, m];
}

// The quiz screen, on two stout legs.
const Q = [-94, -2], QW = 48, QH = 31, QY = G + 10;
for (const x of [6, QW - 10]) box(Q[0] + x, G, Q[1] - 4, Q[0] + x + 4, QY + 4, Q[1] - 1, 'gate');
box(Q[0] - 2, QY - 2, Q[1] - 4, Q[0] + QW + 2, QY + QH + 2, Q[1], 'gate'); box(Q[0], QY, Q[1], Q[0] + QW, QY + QH, Q[1] + .4, 'ink', { screen: 1 });

// The pad over its trench, and a plain service tower.
{ const [x, z] = PAD; box(x - 27, G, z - 19, x + 25, G + 5, z + 18, 'deck', { deck: 1 });
  box(x - 23, G + 5, z - 9, x + 23, G + 13, z + 10, 'steel', { table: 1 });
  const t = x + 21, k = z - 20, h = 94; box(t + 2, G, k - 5, t + 13, G + h, k + 4, 'gate', { shaft: 1 });
  for (let y = 16; y <= h; y += 19.5) box(t, G + y, k - 7, t + 15, G + y + 3, k + 7, 'pale');
  for (const a of [0, 12]) box(t + a, G, k + 4, t + a + 3, G + h, k + 7, 'gate');
  box(t + 4, G + h, k - 4, t + 11, G + h + 7, k + 3, 'red');
  for (const y of [52, 91]) box(x + 6, G + y - 4, z - 9, t + 6, G + y, z - 5, 'steel'), box(t + 3, G + y - 4, k + 4, t + 7, G + y, z - 5, 'steel'); }

// The rocket: saffron, with the flag's three bands, and two boosters.
const BASE = G + 14; // the nozzles sit inside the table
{ const n = prims.length, [x, z] = PAD, R0 = 9.6, body = 88;
  const nose = (X, Y, Z, r, h, m, k = 7) => { const at = t => r * Math.cos(t * Math.PI / 2) ** .8; for (let i = 0; i < k; i++) cyl(X, Y + h * i / k, Z, at(i / k), i === k - 1 ? .5 : at((i + 1) / k), h / k + .05, m); };
  cyl(x, BASE, z, R0, R0, body, 'saff', { core: 1 }); nose(x, BASE + body, z, R0, 28, 'red', 9);
  for (const s of [-1, 1]) { const X = x + s * 15.4, Z = z + 2; cyl(X, BASE, Z, 5.6, 5.6, 42, 'red', { boost: 1 }); nose(X, BASE + 42, Z, 5.6, 13, 'cream', 5); }
  for (const p of prims.slice(n)) p.who = 'rocket'; }

[[-94, -44, 1.25], [-80, -56, 1.1], [-64, -50, 1.2], [-46, -57, .95], [-30, -54, .8], [62, -56, .85]].forEach(([x, z, s], i) => tree(x, G - 1, z, s * 1.25, i + 31));

// ---------- render ----------
const within = (x, z) => x >= CUT[0] && x <= CUT[1] && z >= CUT[2] && z <= CUT[3];
// The two cut faces we can see: turf, then banded earth, and the sea with its bed.
function wallHit(o) { let best = null; for (const [a, v, n] of [[2, CUT[3], [0, 0, 1]], [0, CUT[0], [-1, 0, 0]]]) { const t = (v - o[a]) / D[a], P = o.map((c, k) => c + D[k] * t); P[a] = v; if (!within(P[0], P[2]) || P[1] < FLOOR || (best && best[0] < t)) continue; const [h, m] = ground(P[0], P[2]); if (P[1] <= Math.max(h, 0)) best = [t, P, n, h, m]; } return best; }
function wallLook([, [x, y, z], n, h, m]) {
  const lit = n[2] ? 3 : 1, u = n[2] ? x : z;
  if (y > h) return ['sea', cl(lit + (y > -1.3 ? 2 : y > -4 ? 1 : y < -13 ? -2 : y < -8 ? -1 : 0) + (vn(u * .09, y * .55, 5) > .7 ? 1 : 0), 0, 5)];
  const d = h - y; if (d < 2 + hash(Math.floor(u / 2), 3, 71) * 2.4) return [m === 'grass' ? m : 'sand', lit + (d < 1.2 ? 1 : 0)];
  if (h < 0 && d < 4) return ['sand', lit];
  const band = Math.floor((d + fbm(u * .03, 2, 6) * 9) / 5.2), stone = hash(Math.floor((u + (Math.floor(y / 2) % 2) * 2) / 4), Math.floor(y / 2), 72) > .95;
  return ['soil', cl(lit + (stone ? 2 : [0, 1, -1, 1, 0, -1][(band % 6 + 6) % 6]) - (y < FLOOR + 2 ? 1 : 0), 0, 5)];
}
const N = W * H; let eye, toSun, mat, tone, depth, id, pos, nor; const use = v => { ({ mat, tone, depth, id, pos, nor } = v); };
function groundHit(o) { for (let y = G + 1; y >= 0; y -= .25) { const t = (y - o[1]) / D[1], x = o[0] + t * D[0], z = o[2] + t * D[2]; if (!within(x, z)) continue; if (y <= 0) return [t, [x, 0, z], 'water']; const g = ground(x, z); if (y <= g[0]) return [t, [x, y, z], g[1]]; } return null; }
function material(p, P, n) {
  const [x, y, z] = P, h = y - BASE;
  if (p.deck && n[2] > .7) return y > G + 1.6 ? Math.floor((x + y) / 5) % 2 ? 'yellow' : 'ink' : 'deck';
  if (p.table && n[2] > .7) { const u = x - PAD[0], v = y - G - 5; if ([[-15.4, 4.4], [0, 7.6], [15.4, 4.4]].some(([a, w]) => Math.abs(u - a) < w - Math.max(0, v - 4)) && v < 6.5) return !stood ? 'ink' : v < 2.4 ? 'HOT2' : v < 4.4 ? 'HOT1' : 'HOT0'; }
  if (p.core) { if (h < 5) return 'steel'; if (h > 50 && h < 54) return 'trim'; if (h >= 54 && h < 69) { return 'cream'; } if (h > 22 && h < 24) return 'red'; }
  if (p.boost) { if (h < 4) return 'steel'; if (h > 33 && h < 37) return 'yellow'; }
  return p.m;
}
function toneOf(P, n, off = 0) { const nl = dot(n, SUN), sh = nl <= .04 || toSun([P[0] + n[0] * .3, P[1] + n[1] * .3, P[2] + n[2] * .3], true); if (sh) return cl(1 + (n[1] > .6 ? 1 : 0) + (off < -1 ? -1 : off), 0, 2) | 0; return cl(Math.round(3 + (nl > .5 ? .9 : .1) + off), 2, 5); }
const roundTone = n => { const u = dot(n, R); return u < -.6 ? 1 : u < -.2 ? 2 : u < .25 ? 3 : u < .48 ? 4 : u < .74 ? 5 : 4; }; // a broad dark side, so the rocket stands off a white page
const CALM = new Map(); // per spot of water, everything that does not move
function water([x, y, z]) {
  const key = x * 4096 + z; let c = CALM.get(key);
  if (c === undefined) { const land = d => ground(x - d, z)[0] > 0 || ground(x, z - d)[0] > 0 || ground(x - d * .7, z + d * .7)[0] > 0; c = land(1.8) ? [7] : land(6) && vn(x * .12, z * .3, 4) > .5 ? [6] : [0, 4.2 + (-z - 50) / 60 + (land(14) ? 1 : 0) + (fbm(x * .03, z * .08, 6) - .5) * 2.4]; CALM.set(key, c); }
  if (c[0]) return ['water', c[0]]; const g = A.glint * TAU; return ['water', cl(Math.round(c[1] + (vn(x * .11 + .3 * Math.sin(g), z * .9 + .45 * (1 - Math.cos(g)), 14) > .88 ? 1.4 : 0)), 1, 6)];
}
function trace(rocket) {
stood = rocket; use({ mat: new Array(N).fill(null), tone: new Int8Array(N), depth: new Float32Array(N).fill(1e9), id: new Array(N).fill(null), pos: new Array(N), nor: new Array(N) }); eye = caster(D); toSun = caster(SUN);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const u = i + .5 - W / 2 - OX, v = OY - j - .5, o = [0, 1, 2].map(a => R[a] * u + U[a] * v - D[a] * 900), q = j * W + i, h = eye(o), g = groundHit(o), w = wallHit(o); let P, n, m, t;
  if (w && (!g || w[0] <= g[0]) && (!h || h[0] > w[0] + .05)) { [m, t] = wallLook(w); [, P, n] = w; depth[q] = w[0]; id[q] = 'wall'; }
  else if (h && (!g || h[0] < g[0])) {
    P = o.map((a, k) => a + D[k] * h[0]); n = h[1]; const p = h[2]; m = material(p, P, n);
    if (p.leafy !== undefined) { const c = vn(i * .42, j * .5, p.leafy) - .5; n = norm([n[0] + c * 1.5, n[1] + c, n[2] + c * 1.2]); t = toneOf(P, n, c > .27 ? 1 : 0); }
    else if (p.who) t = roundTone(n);
    else t = toneOf(P, n, p.deck && n[1] > .7 && (Math.floor(P[0] / 13) % 2 ^ Math.floor(P[2] / 9) % 2) ? -1 : p.shaft && Math.floor(P[1] / 5) % 2 ? -1 : 0);
    id[q] = p; depth[q] = h[0];
  } else if (g) {
    [, P, m] = g; depth[q] = g[0]; id[q] = m; n = [0, 1, 0];
    if (m === 'water') [m, t] = water(P);
    else {
      const f = fbm(P[0] * .11, P[2] * .2, 2), e = 1.4, dx = ground(P[0] + e, P[2])[0] - ground(P[0] - e, P[2])[0], dz = ground(P[0], P[2] + e)[0] - ground(P[0], P[2] - e)[0]; n = norm([-dx * .5, 2.4, -dz * .5]);
      const top = ground(P[0], P[2])[0]; if (m === 'duct' || (m === 'kerb' && P[1] < top - 1 && P[2] < PAD[1])) { const deep = G - P[1]; t = m === 'duct' ? 0 : deep < 3 ? 2 : deep < 7 ? 1 : 0; m = 'stone'; n = [-.6, .3, .75]; }
      else if (m === 'kerb') { m = 'deck'; t = toneOf(P, [0, 1, 0]); }
      else t = toneOf(P, n, f > .62 ? 1 : f < (m === 'grass' ? .36 : .3) ? -1 : 0);
    }
  } else continue;
  mat[q] = m; tone[q] = t; pos[q] = P; nor[q] = n;
}
// The wheel on the white band, placed by hand so it stays round.
if (rocket) { const [x, y] = project([PAD[0], BASE + 61.5, PAD[1]]).map(Math.floor); ['..###..', '.#...#.', '#..#..#', '#.###.#', '#..#..#', '.#...#.', '..###..'].forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') { const q = (y + 1 + j) * W + x - 3 + i; mat[q] = 'blue'; tone[q] = 1; } })); }
// Edges: light catches near rims, contact darkens what sits just behind.
const T = Int8Array.from(tone);
for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
  const q = j * W + i, p = id[q]; if (!p || typeof p === 'string' || p.who) continue; const a = q - W, b = q + W, r = q + 1;
  if (nor[q][1] < .6 && nor[a] && id[a] === p && nor[a][1] > .7 && T[q] > 2) tone[q] = Math.min(5, T[q] + 1);
  if (depth[a] - depth[q] > 5 && T[q] > 2 && p.leafy === undefined) tone[q] = Math.min(5, T[q] + 1);
  if (depth[q] - depth[r] > 4 || depth[q] - depth[b] > 5) tone[q] = Math.max(T[q] > 2 ? 2 : 0, T[q] - 1);
}
return { mat, tone, depth, id, pos, nor };
}
const flow = v => ({ ...v, tone: v.tone.map((t, q) => v.id[q] === 'water' ? water(v.pos[q])[1] : t) });
// A light wind: most clumps of leaves sit one pixel over. still.js shows this pose in bands that cross the trees.
function gust(v) { const o = Object.fromEntries(Object.entries(v).map(([k, a]) => [k, a.slice()])); for (let q = 1; q < N; q++) { const p = v.id[q - 1]; if (p && p.leafy !== undefined && hash(p.c[0], p.c[1], 7) > .3 && (v.id[q] === p || v.depth[q] > v.depth[q - 1])) for (const k in o) o[k][q] = v[k][q - 1]; } return o; }

// ---------- light at night: the rocket and the screen, nothing else ----------
const FIRE = [PAD[0] + 3, G + 9, PAD[1] + 10], GLOW = [Q[0] + QW / 2, QY + QH / 2, Q[1] + 6];
const lamp = (L, r, P, n) => { const v = L.map((a, k) => a - P[k]), d = Math.hypot(...v); return Math.max(0, .3 + .7 * dot(n, v.map(a => a / d))) * Math.max(0, 1 - d / r) ** 1.5; };
let burn = 0; // the strength of the rocket's fire
const lightAt = (P, n) => [burn && lamp(FIRE, 112, P, n) * burn, P[2] > Q[1] - 1 ? lamp(GLOW, 84, P, n) * 1.25 : 0];
const night = (c, w, s, k) => [c[0] * (.2 * k + w * 1.02 + s * .34) + 8, c[1] * (.255 * k + w * .7 + s * .52) + 10, c[2] * (.37 * k + w * .42 + s * .98) + 18].map(v => Math.min(255, v));
const step = (v, i, j) => cl(Math.round(v * 6 + (bay(i, j) - .5) * .34) / 6);

// ---------- students, seen from behind ----------
// Key: k hair, s skin, 1-3 shirt, 4-6 shorts or skirt, b bag, r ribbon, h socks, i shoes. Right is the lit side.
const HEAD = { boy: ['..kkkkk..', '.kkkkkJk.', '.kkkkkJJ.', '.kkkkkkJ.', 'skkkkkkkS', '.skkkkkS.', '...ssS...'], plaits: ['..kkkkk..', '.kkkkJkk.', '.kkkkkJJ.', 'kkkkkkkJk', 'kskkkkkSk', 'rrskkkSrr', 'kk.ssS.kJ'], tail: ['..kkkkk..', '.kkkkkJk.', '.kkkrkJJ.', '.kkrkJrJ.', 'skkkkJkkS', '.skkkJkS.', '...kkJ...'] };
const BODY = { boy: ['..12233..', '.1122333.', '.1122333.', '.1122333.', '.1122333.', '.1122333.', '.4455566.', '.4455566.', '.445.566.', '.445.566.', '.sS...sS.', '.sS...sS.', '.hh...hH.', '.ii...ii.'], girl: ['..12233..', '.1122333.', '.1122333.', '.1122333.', '.1122333.', '.4455566.', '445555666', '445455656', '445455656', '.........', '.sS...sS.', '.hh...hH.', '.hh...hH.', '.ii...ii.'].map((r, i) => i === 9 ? '.sS...sS.' : r) };
const BAG = ['.........', '..bbbBB..', '..bbbBB..', '..aaaaB..', '..bbbBB..', '..bbbBB..'];
const KEY = { k: ['ink', 1], J: ['ink', 3], s: ['wood', 3], S: ['wood', 4], r: ['red', 4], h: ['pale', 3], H: ['pale', 5], i: ['ink', 1], 1: ['pale', 2], 2: ['pale', 3], 3: ['pale', 5], 4: ['blue', 0], 5: ['blue', 1], 6: ['blue', 2] };
// arms: from the shoulder, as [x, y] steps for a two-pixel stroke
const ARM = { up: [[1, 0], [2, -1], [2, -2], [3, -3], [3, -4], [3, -5], [3, -6], [3, -7]], point: [[1, 0], [2, 0], [3, -1], [4, -2], [5, -3], [6, -4], [7, -5]], down: [[1, 1], [1, 2], [1, 3], [1, 4], [1, 5]] };
function student(px, X, Z, { head, girl, bag, left = 'down', right = 'down', hop = 0 }) {
  const P = [X, ground(X, Z)[0], Z], [x, y] = project(P).map(Math.floor), cells = new Map(), set = (i, j, c) => cells.set(i + ',' + j, c);
  for (const [s, pose, sx] of [[-1, left, 1], [1, right, 6]]) ARM[pose].forEach(([dx, dy], k, all) => { for (const o of [0, 1]) for (const e of pose === 'point' ? [0, 1] : [0]) { const at = [sx + s * dx + o, 8 + dy + e]; if (!e || !cells.has(at.join())) set(...at, k < 4 ? (e || !o ? '2' : '3') : e || (!o && pose !== 'point') ? 's' : 'S'); } });
  [...HEAD[head], ...BODY[girl ? 'girl' : 'boy']].forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') set(i, j, c); }));
  if (bag) BAG.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') set(i, j + 7, c); }));
  const key = { ...KEY, b: [bag, 2], B: [bag, 4], a: [bag, 1] }, x0 = x - 4, y0 = y - 20 - hop;
  for (let j = -1; j <= 1; j++) for (let i = -5; i <= 4; i++) if (Math.abs(i + .5) + Math.abs(j) * 2 < 6) px(x + i - 1, y + j, mat[(y + j) * W + x + i - 1], 1, 1); // shadow
  // At night the rocket and the screen each catch the edge that faces them.
  const near = lamp(FIRE, 130, P, [0, .3, -.95]) * burn / 1.5, side = PAD[0] - X > 0 ? 1 : -1, blue = P[2] > Q[1] ? lamp(GLOW, 100, P, [0, .3, -.95]) : 0, has = (i, j) => cells.has(i + ',' + j);
  for (const [k, c] of cells) { const [i, j] = k.split(',').map(Number), top = !has(i, j - 1); px(x0 + i, y0 + j, ...key[c], [near * (!has(i + side, j) ? 3.2 : top ? 2.4 : 1), blue * (!has(i - side, j) || top ? 2 : .5)]); }
}
const CLASS = [
  [-66, 40, { head: 'tail', girl: 1, right: 'point' }], [-38, 34, { head: 'boy', bag: 'red', left: 'up', right: 'up' }], [-12, 38, { head: 'plaits', girl: 1, right: 'point' }], [24, 36, { head: 'boy', bag: 'yellow', left: 'point' }],
  [-82, 62, { head: 'boy', bag: 'trim', right: 'up' }], [-54, 64, { head: 'plaits', girl: 1, bag: 'violet', left: 'up', right: 'up', hop: 3 }], [-27, 62, { head: 'boy', right: 'point' }], [0, 66, { head: 'tail', girl: 1, bag: 'red', left: 'up', right: 'up' }], [29, 62, { head: 'boy', bag: 'trim', left: 'up', right: 'up', hop: 2 }],
];

function details(px) {
  // The question: a ringed planet and three answers.
  const [x0, y0] = project([Q[0], QY + QH, Q[1] + .4]), scr = (u, v, m, t) => { if (u >= 0 && u < 46 && v >= 1 && v < 27) px(Math.floor(x0 + u), Math.floor(y0 + v - u * .108 + .5), m, t, 'lit'); };
  for (let u = 0; u < 47; u++) for (let v = 1; v < 27; v++) scr(u, v, 'SCREEN', hash(u, v, 51) > .985 ? 2 : v > 18 ? 1 : 0);
  for (let v = -8; v <= 8; v++) for (let u = -8; u <= 8; u++) if (u * u + v * v < 66) scr(30 + u, 13 + v, 'saff', u * .5 - v * .6 + (Math.floor(v / 2.4) % 2 ? 1.2 : -1) > 2.6 ? 5 : u * .5 - v * .6 > -2.5 ? 4 : 2);
  for (let a = 0; a < 6.28; a += .04) { const u = Math.cos(a) * 14, v = Math.sin(a) * 3.2 - u * .28; if (Math.sin(a) > 0 || u * u + v * v > 68) { scr(Math.round(30 + u), Math.round(13 + v), 'cream', 5); } }
  for (let k = 0; k < 3; k++) for (let u = 4; u < 14; u++) for (let v = 0; v < 4; v++) scr(u, 5 + k * 7 + v, k === 1 ? 'trim' : 'violet', k === 1 ? 4 : 3);
  palm(px, [86, -46], 50, 9, 3);
}
// One coconut palm: a stout leaning trunk and broad fronds.
function palm(px, [X, Z], h, lean, seed) {
  const [x0, y0] = project([X, ground(X, Z)[0], Z]).map(Math.floor), L = [lamp(FIRE, 112, [X, G + 20, Z], [-.6, 0, .8]) * 1.5, 0]; let x = x0, y = y0;
  for (let i = -3; i < h; i++) { x = x0 + lean * (Math.max(0, i) / h) ** 1.7; y = y0 - i; for (let k = -1; k < 3; k++) px(Math.round(x) + k, y, 'wood', i % 5 === 0 ? 1 : k < 1 ? 2 : k < 2 ? 3 : 4, L); }
  const n = 8, order = [...Array(n).keys()].sort((a, b) => Math.sin(b / (n - 1) * Math.PI) - Math.sin(a / (n - 1) * Math.PI));
  for (const k of order) { const a = Math.PI * (1.12 - k / (n - 1) * 1.24), len = 21 + hash(k, seed, 61) * 5, up = Math.sin(a), lit = Math.cos(a) > -.2, wind = Math.sin(A.palm * Math.PI + k * .7) - Math.sin(k * .7);
    for (let i = 0; i < len; i++) { const f = i / len, u = x + Math.cos(a) * i * 1.02 + f * f * wind * 1.3, v = y - up * i * .8 + f * f * (13 + up * 7 + wind * (up > .8 ? .3 : 1)), leaf = Math.sin(Math.PI * Math.min(1, f * .84 + .14)) * 8; for (let s = 1; s < leaf; s++) if (s < leaf * .7 || (i + s) % 4 > 1) px(Math.round(u - Math.cos(a) * s * .5), Math.round(v + s), 'leaf', s < 2 ? (lit ? 4 : 3) : s < leaf * .55 ? (lit ? 3 : 2) : 1, L); px(Math.round(u), Math.round(v), 'leafB', lit ? 5 : 4, L); px(Math.round(u), Math.round(v - 1), 'leafB', lit ? 4 : 3, L); } }
  for (const [a, b] of [[-3, 1], [1, 2]]) for (let u = 0; u < 3; u++) for (let v = 0; v < 3; v++) px(Math.round(x) + a + u, y + b + v, 'saff', u + 1 - (v > 1 ? 1 : 0) + 1, L);
}

// ---------- PNG ----------
const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; }), crc = b => { let c = ~0; for (const v of b) c = crcT[(c ^ v) & 255] ^ c >>> 8; return ~c >>> 0; };
function png(img, w, h, s, bg) {
  const raw = Buffer.alloc((w * s * 4 + 1) * h * s); for (let y = 0; y < h * s; y++) for (let x = 0; x < w * s; x++) { const q = ((y / s | 0) * w + (x / s | 0)) * 4, o = y * (w * s * 4 + 1) + 1 + x * 4, on = img[q + 3]; for (let a = 0; a < 3; a++) raw[o + a] = on ? img[q + a] : bg ? bg[a] : 0; raw[o + 3] = on || bg ? 255 : 0; }
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); }, hd = Buffer.alloc(13); hd.writeUInt32BE(w * s, 0); hd.writeUInt32BE(h * s, 4); hd[8] = 8; hd[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function indexed(px, w, h) { // px: 0 is clear, otherwise 0x1rrggbb. Past 255 colours, near neighbours share the one used most.
  const uses = new Map(); for (const v of px) if (v) uses.set(v, (uses.get(v) || 0) + 1);
  const ranked = [...uses.keys()].sort((a, b) => uses.get(b) - uses.get(a)), gap = (a, b) => Math.max(...[16, 8, 0].map(k => Math.abs((a >> k & 255) - (b >> k & 255)))); let pal, reach = -1;
  do { reach++; pal = [0]; for (const v of ranked) if (!pal.some((p, i) => i && gap(p, v) <= reach)) pal.push(v); } while (pal.length > 256);
  const at = new Map([[0, 0]]); for (const v of ranked) { let best = 1; for (let i = 2; i < pal.length; i++) if (gap(pal[i], v) < gap(pal[best], v)) best = i; at.set(v, best); } if (reach) console.log(uses.size, 'colours in', pal.length - 1, 'none moved by more than', reach, 'of 255');
  const raw = Buffer.alloc((w + 1) * h), hd = Buffer.alloc(13); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[y * (w + 1) + 1 + x] = at.get(px[y * w + x]);
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); }; hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 3;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('PLTE', Buffer.from(pal.flatMap(v => [v >> 16 & 255, v >> 8 & 255, v & 255]))), chunk('tRNS', Buffer.from([0])), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ---------- compose ----------
const SCREEN = [[28, 36, 92], [38, 50, 116], [214, 222, 240]], HOT = { HOT0: [120, 46, 40], HOT1: [236, 132, 58], HOT2: [255, 226, 140] };
const STEAM = [['#aebac6', '#cbd5dc', '#e6ebea', '#fbfbf6'].map(rgb), ['#5b4048', '#96584a', '#d58a55', '#f8c27c'].map(rgb)], NIGHT_SMOKE = ['#2f3242', '#3d4152', '#525668', '#6d7082'].map(rgb), BLAZE = ['#b8623c', '#e08a48', '#f7b765', '#ffe3a0'].map(rgb);
const pack = c => 1 << 24 | Math.round(c[0]) << 16 | Math.round(c[1]) << 8 | Math.round(c[2]);
// L: 'lit' keeps its own colour, 1 is a shadow on the ground, [warm, cool] sets the light.
const pen = (dark, out) => (i, j, m, t, L) => {
  const q = j * W + i; if (i < 0 || i >= W || j < 0 || j >= H || !m || (L === 1 && (!pos[q] || typeof id[q] !== 'string' || id[q] === 'wall'))) return; const c = m === 'SCREEN' ? SCREEN[t] : RAMP[m][Math.min(t, RAMP[m].length - 1)];
  if (!dark || L === 'lit') { out[q] = pack(c); return; } const [w, s] = L === 1 ? lightAt(pos[q], nor[q]).map(v => v * .4) : L; out[q] = pack(night(c, step(w, i, j), step(s, i, j), 1.15)); };
function surface(q, dark) {
  const i = q % W, j = q / W | 0, m = mat[q], t = tone[q], P = pos[q], p = id[q]; if (HOT[m]) return pack(HOT[m]); const c = RAMP[m][Math.min(t, RAMP[m].length - 1)]; if (!dark) return pack(c);
  if (p.who) return pack(night(c, Math.round((m === 'ink' ? .9 : mix(.98, .62, cl((P[1] - BASE) / 116))) * 8) / 8, dot(nor[q], R) < -.8 ? .4 : 0, .75));
  let [w, s] = lightAt(P, nor[q]); if (p === 'wall') w = s = 0; if (m === 'water') { w = hash(j, i >> 3, 5) < w * 1.5 ? w * 1.4 : 0; s = 0; } const lit = w > .12 && t < 3 && nor[q][2] > -.2 && typeof p !== 'string' ? RAMP[m][3] : c;
  return pack(night(lit, step(w, i, j), step(s, i, j), p === 'wall' ? 1.35 : m === 'water' ? 1 : t > 2 ? 1.1 : .8));
}
// Everything but the students and the steam, which are layers of their own.
function compose(dark) { const out = new Int32Array(N); for (let q = 0; q < N; q++) if (mat[q]) out[q] = surface(q, dark); details(pen(dark, out)); return out; }
function kids(dark) { const out = new Int32Array(N), px = pen(dark, out); CLASS.forEach(([X, Z, o], n) => student(px, X, Z, A.kids ? (n + A.kids) % 2 ? { ...o, left: 'up', right: 'up', hop: 3 } : { ...o, hop: 0 } : o)); return out; }
// Steam rolling off the pad while the rocket waits.
function steam(dark) {
  const out = new Int32Array(N), g = A.steam * TAU;
  for (const [X, Z, k0] of [[-22, -8, 5], [-29, -4, 6.5], [-38, -9, 5], [-45, -5, 3], [30, -1, 4.5], [38, -4, 6], [47, -3, 4.5], [55, -6, 3]]) {
    const [x, y] = project([X, G + 2, Z]), k = k0 * (1 + .16 * (Math.sin(g + X) - Math.sin(X))), a = .8 * Math.sin(g), b = .8 * (Math.cos(g) - 1);
    for (let j = Math.ceil(-k0 * 2) + k0 % 1; j <= k * .6; j++) for (let i = -k0 * 2.5; i <= k * 1.25; i++) { if (j < -k || i < -k * 1.25) continue; const d = (i / k / 1.25) ** 2 + (j / k) ** 2; if (d > 1 - vn(i * .5 + 40 + a, j * .5 + 40 + b, k0) * .35) continue; const v = i / k * .4 * (dark ? -Math.sign(X) * 1.6 : 1) - j / k * .8 + (vn(i * .4 + 40 + a, j * .4 + 40 + b, X + 90) - .5) * .7, q = Math.floor(y + j) * W + Math.floor(x + i); if (!drawn[q]) out[q] = pack(STEAM[+dark][v > .4 ? 3 : v > -.05 ? 2 : v > -.4 ? 1 : 0]); }
  }
  return out;
}

// ---------- the launch ----------
// Ground cloud and trail are puffs with a birth, a drift and an end. Most of the cloud leaves through the trench, over the sea.
const FPS = 7, FLY = 60, LIFT = 1.1, [NX, NY] = project([PAD[0], BASE, PAD[1] + 9.6]), climb = t => t < LIFT ? 0 : 8.6 * (t - LIFT) ** 2, PUFFS = [];
for (let k = 0; k < 84; k++) { const far = hash(k, 81) * 1.7 - .7, out = Math.sign(far) * Math.min(1, Math.abs(far)) ** .7, vx = out * (out > 0 ? 82 : 50); PUFFS.push({ born: .1 + hash(k, 82) * 2.4 + (1 - Math.abs(out)) * .5, x: NX + out * 14, y: NY + 3 + hash(k, 83) * 8, vx, vy: -3 - hash(k, 84) * 20 * (1 - Math.abs(out) * .7) - vx * .06, r: 3.6 + hash(k, 85) ** 1.6 * 9 * (1.15 - Math.abs(out) * .5), life: 3.4 + hash(k, 86) * 2.2, k }); }
for (let h = 6, k = 100; h < 250; h += 5, k++) PUFFS.push({ born: LIFT + Math.sqrt(h / 8.6), x: NX + (hash(k, 87) - .5) * 4, y: NY - h + 4, vx: -5 - hash(k, 88) * 4, vy: -1, r: 5 + hash(k, 89) * 4.6, life: 2.3 + hash(k, 90) * 1.2, k });
PUFFS.sort((a, b) => a.y - b.y);
function launch(f, dark, empty) {
  const t = f / FPS, up = Math.round(climb(t)), jolt = t > .4 && t < LIFT ? f % 2 : 0, burning = t > .15 && NY - up > -30, heat = burning ? Math.min(1, t / .8) * (.92 + .08 * Math.sin(f * 2.4)) : 0, fy = NY - up, v = Int32Array.from(empty);
  const set = (i, j, c) => { if (i >= 0 && i < W && j >= 0 && j < H && bay(i, j) < (j + 2) / 24) v[j * W + i] = pack(c); };
  // The ground: the rocket's shadow thins as it climbs, and at night its fire goes with it.
  use(BARE); if (up < 60) { tone = Int8Array.from(BARE.tone); for (let q = 0; q < N; q++) if (typeof FULL.id[q] === 'string' && FULL.mat[q] === mat[q] && bay(q % W, q / W | 0) > up / 60) tone[q] = FULL.tone[q]; }
  FIRE[1] = G + 9 + up / cp; burn = dark ? (1.5 + heat * 1.1) * cl(1 - up / 260) : 0; for (let q = 0; q < N; q++) if (mat[q] && !drawn[q]) v[q] = surface(q, dark); FIRE[1] = G + 9; burn = 0;
  if (up < 34) for (let q = 0; q < N; q++) if (HOT[FULL.mat[q]]) v[q] = pack(HOT[FULL.mat[q]]);
  if (fy > -10) { use(FULL); for (let q = 0; q < N; q++) if (id[q] && id[q].who) { const c = surface(q, dark); set(q % W + jolt, (q / W | 0) - up, [c >> 16 & 255, c >> 8 & 255, c & 255]); } }
  if (burning) for (const [dx, w, l] of [[0, 6.4, 36], [-15, 3.6, 22], [15, 3.6, 22]]) { const len = (l + hash(f, dx, 91) * 10) * Math.min(1, t / .7) * (up ? 1 : .3); for (let k = 0; k < len && fy + k < NY + 9; k++) { const h = w * (1 - (k / len) ** 1.6); for (let x = -h; x <= h; x += .5) set(Math.floor(NX + dx + x + jolt), Math.floor(fy + k - dx * .1), k < len * .4 && Math.abs(x) < h * .55 ? [255, 247, 214] : k < len * .72 ? [255, 204, 112] : [240, 138, 62]); } }
  for (const p of PUFFS) {
    const a = t - p.born; if (a < 0 || a > p.life) continue; const ease = 1 - Math.exp(-a * 1.25), cx = p.x + p.vx * ease, py = p.y + p.vy * ease * 1.3, r = p.r * (.35 + .65 * (1 - Math.exp(-a * 1.6))) + a * .5, thin = Math.max(0, a / p.life - .38) * 1.75;
    for (let y = -r; y <= r; y++) for (let x = -r * 1.2; x <= r * 1.2; x++) { const d = (x / r / 1.2) ** 2 + (y / r) ** 2; if (d > 1) continue; const i = Math.floor(cx + x), j = Math.floor(py + y); if (thin && vn((x + 40) * .27, (y + 40) * .32, p.k) < thin) continue;
      const s = x / r * .5 - y / r * .75 + (vn((x + 40) * .24, (y + 40) * .24, p.k + 1) - .5) * .8, lit = s > .34 ? 3 : s > -.16 ? 2 : s > -.52 ? 1 : 0, near = heat * (1 - Math.hypot(i - NX, j - fy - 6) / (dark ? 60 : 26)) + (bay(i, j) - .5) * .1; set(i, j, near > .12 ? BLAZE[cl(Math.round(near * 3.4 + lit * .3 - .3), 0, 3)] : (dark ? NIGHT_SMOKE : STEAM[0])[lit]); }
  }
  return v;
}

// ---------- output ----------
const FULL = trace(true), BARE = trace(false), drawn = new Int32Array(N); use(FULL); details(pen(false, drawn));
const over = (...layers) => { const v = new Int32Array(N); for (const l of layers) for (let q = 0; q < N; q++) if (l[q]) v[q] = l[q]; return v; };
const diff = (v, from) => v.map((c, q) => c !== from[q] ? c : 0), picture = v => { const o = new Uint8ClampedArray(N * 4); for (let q = 0; q < N; q++) if (v[q]) { o[q * 4] = v[q] >> 16 & 255; o[q * 4 + 1] = v[q] >> 8 & 255; o[q * 4 + 2] = v[q] & 255; o[q * 4 + 3] = 255; } return o; };
const QUICK = process.argv[2] === 'quick', META = {}, put = (name, data) => writeFileSync(new URL(`../../public/art/${name}`, import.meta.url), data);
for (const dark of [false, true]) {
  const name = dark ? 'night' : 'day', rest = dark ? 1.5 : 0; use(FULL); burn = rest; const ready = compose(dark), class0 = kids(dark), still = over(ready, steam(dark), class0);
  if (QUICK) { put(`quick-launch-${name}.png`, png(picture(still), W, H, 1)); continue; }
  put(`launch-${name}.png`, png(picture(still), W, H, 1));
  use(BARE); burn = 0; const empty = compose(dark), owned = new Uint8Array(N), frames = [], parts = {};
  const add = (part, list) => { let x0 = W, y0 = H, x1 = 0, y1 = 0; for (const v of list) for (let q = 0; q < N; q++) if (v[q]) { const i = q % W, j = q / W | 0; x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); } const w = x1 - x0 + 1, h = y1 - y0 + 1; parts[part] = [x0, y0, w, h, list.length, 0]; frames.push([part, w, h, list.map(v => { const o = new Int32Array(w * h); for (let j = 0; j < h; j++) o.set(v.subarray((y0 + j) * W + x0, (y0 + j) * W + x0 + w), j * w); return o; })]); };
  for (const [part, count] of [['palm', 5], ['trees', 1], ['glint', 12]]) {
    const shots = []; for (let f = 0; f < count; f++) { A = { ...REST, [part]: f / count }; use(part === 'trees' ? gust(BARE) : part === 'glint' ? flow(BARE) : BARE); shots.push(compose(dark)); } A = REST;
    if (part !== 'trees' && shots[0].some((c, q) => c !== empty[q])) throw new Error(part + ' does not start on the still');
    for (let q = 0; q < N; q++) if (owned[q] || shots.every(v => v[q] === empty[q])) for (const v of shots) v[q] = 0; else owned[q] = 1; add(part, shots);
  }
  const shots = [diff(ready, empty)]; for (let f = 1; f <= FLY; f++) shots.push(diff(launch(f, dark, empty), empty));
  for (const k of [.25, .5, .75]) shots.push(shots[0].map((c, q) => bay(q % W, q / W | 0) < k ? c : 0)); add('launch', shots); // then a new rocket fades in
  use(FULL); const puffs = Array.from({ length: 12 }, (_, f) => { A = { ...REST, steam: f / 12 }; return steam(dark); }); add('steam', puffs);
  // The class: at rest, two poses of the cheer in brighter light, and with the pad empty.
  const poses = [0, 1, 2, 0].map((pose, f) => { A = { ...REST, kids: pose }; use(f ? BARE : FULL); burn = dark ? [1.5, 2.2, 2.2, 0][f] : 0; return kids(dark); }); A = REST; burn = 0; add('kids', poses);
  add('road', [empty.map((c, q) => c !== still[q] || [...puffs, ...poses].some(v => v[q]) ? c : 0)]); // the empty pad under all of it, laid down first
  const same = over(empty, shots[0], steam(dark), class0); if (same.some((c, q) => c !== still[q])) throw new Error('the layers do not add up to the still');
  const w = Math.max(...frames.map(f => f[1])), h = frames.reduce((s, f) => s + f[2] * f[3].length, 0), all = new Int32Array(w * h); let y = 0;
  for (const [part, fw, fh, list] of frames) { parts[part][5] = y; for (const o of list) { for (let j = 0; j < fh; j++) all.set(o.subarray(j * fw, (j + 1) * fw), (y + j) * w); y += fh; } }
  put(`launch-${name}-moving.png`, indexed(all, w, h)); META[dark ? 'dark' : 'light'] = parts;
}
if (!QUICK) { put('launch-moving.js', '// Written by launch.mjs. Each part: x, y, width, height, frames, row in the sheet.\nconst MOVING = ' + JSON.stringify(META) + ';\n'); console.log(prims.length, 'forms'); }
