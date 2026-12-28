// Durgapur Barrage stills. Forms are ray-cast in 3D under one sun, then toned
// with hand-picked ramps on a small pixel grid. Run: node scripts/art/durgapur.mjs
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// The scene is rendered twice, side by side: here with an empty road, and in a second process with the traffic on it.
const QUICK = process.argv[2] === 'quick', TRAFFIC = QUICK || process.argv[2] === 'traffic', RIDERS = ['cycle', 'truck', 'bus'];
const busy = TRAFFIC ? null : new Promise((ok, no) => execFile(process.execPath, [fileURLToPath(import.meta.url), 'traffic'], { encoding: 'buffer', maxBuffer: 1 << 26 }, (e, out) => e ? no(e) : ok(out)));
const put = (name, data) => writeFileSync(new URL(`../../public/art/${name}`, import.meta.url), data);
let dim = false, cut = null, rider = null; // cutting vehicles out, without lamplight on them

const W = 640, H = 250, OX = 0, OY = 196; // OY: rows above the world origin
const rad = a => a * Math.PI / 180, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
// Same values are asked for constantly, so remember them; a clash just recomputes.
const MEMO = new Float64Array(1 << 20).fill(NaN);
const hash = (a, b = 0, c = 0) => { const k = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(c * 8, 83492791)) >>> 14 << 2; if (MEMO[k] === a && MEMO[k + 1] === b && MEMO[k + 2] === c) return MEMO[k + 3]; const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453, v = s - Math.floor(s); MEMO[k] = a; MEMO[k + 1] = b; MEMO[k + 2] = c; return MEMO[k + 3] = v; };
const vn = (x, y, s = 0, wrap = 0) => { const i = Math.floor(x), j0 = Math.floor(y), j = wrap ? (j0 % wrap + wrap) % wrap : j0, j1 = wrap ? (j + 1) % wrap : j + 1, f = x - i, g = y - j0, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j, s) * (1 - u) + hash(i + 1, j, s) * u) * (1 - v) + (hash(i, j1, s) * (1 - u) + hash(i + 1, j1, s) * u) * v; };
const mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
// Where each moving part is in its loop. All zero is the still.
const REST = { falls: 0, smoke: 0, light: 0, glint: 0, boat: 0, stand: 0, graze: 0, calf: 0, lie: 0, egret: 0 }; let A = REST;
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
  hill: ['#a9bcc4', '#b4c5ca', '#bfced0', '#c9d6d4', '#d3ddd9', '#dde4df'], wood: ['#38262f', '#523438', '#724840', '#9a6749', '#bd8a5c', '#dcb380'], mat: ['#5f4a4d', '#80644f', '#a58454', '#cfa961', '#e4c47f', '#f3dca4'],
};
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
for (const k in RAMP) RAMP[k] = RAMP[k].map(rgb);
const moonlit = (c, k = 1) => [c[0] * .19 * k + 7, c[1] * .245 * k + 9, c[2] * .36 * k + 17], lamplit = (c, k) => [c[0] * k * 1.02 + 16, c[1] * k * .68 + 8, c[2] * k * .36 + 8];

// ---------- primitives ----------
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
  for (const p of prims) { if (p.ghost) continue; const c = p.t === 1 ? [p.c[0], p.c[1] + p.H / 2, p.c[2]] : p.c, r = p.t === 0 ? Math.hypot(...p.h) : p.t === 1 ? Math.hypot(Math.max(p.r0, p.r1), p.H / 2) : Math.max(...p.r), u = dot(c, a), v = dot(c, b); for (let i = Math.floor((u - r) / S); i <= (u + r) / S; i++) for (let j = Math.floor((v - r) / S); j <= (v + r) / S; j++) { const k = key(i, j); bins.has(k) || bins.set(k, []); bins.get(k).push(p); } }
  return (o, any) => { let best = null; for (const p of bins.get(key(Math.floor(dot(o, a) / S), Math.floor(dot(o, b) / S))) || []) { const h = hit(p, o, d); if (h && (!best || h[0] < best[0])) { best = [h[0], h[1], p]; if (any) return best; } } return best; };
}

// ---------- the barrage ----------
const LOW = 4, HIGH = 23, ROAD = 38, BAY = 27, PIER = 7, X0 = -13 * BAY, BANK = 118, LAND = 37;
const CUT = [27, 236, -80, 98], FLOOR = -12, level = z => z < 5 ? HIGH : LOW; // the block: x from, to, z from, to
const OPEN = new Set([1, 2]), LAMPS = [];
for (let k = -13; k * BAY < BANK + 4; k++) {
  const x = k * BAY, w = PIER / 2, j = (hash(k, 3) - .5) * 1.6;
  box(x - w, -4, -16, x + w, ROAD - 4, 13, 'pier', { k }); box(x - w, -4, 13, x + w, 27 + j, 24, 'pier', { k }); box(x - w, -4, 24, x + w, 20 + j, 37, 'pier', { k }); box(x - w, -4, 37, x + w, 13 + j * .5, 46, 'pier', { k }); cyl(x, -4, 46, w, w, 17 + j * .5, 'pier', { k });
  box(x - w - 1, ROAD - 5, -11, x + w + 1, ROAD - 3, 11, 'deck');
  if (k * BAY + BAY < BANK + 6) { const up = OPEN.has(k); box(x + w, up ? 18 : -4, 5, x + BAY - w, up ? 34 : 29, 7, 'gate', { k, up }); if (!up) for (const y of [8, 15, 22]) box(x + w, y, 7, x + BAY - w, y + 1.6, 8.6, 'gate', { rib: 1 }); }
  // Energy-breaking blocks below the apron, a few lost to the river.
  for (let b = 0; b < 3; b++) if (!OPEN.has(k) && hash(k, b, 7) > .3) { const bx = x + 8 + b * 6, bz = 45 + hash(k, b, 2) * 7; box(bx, -2, bz, bx + 3.4, 6 + hash(k, b) * 2.4, bz + 3.4, 'pier', { k }); }
}
box(BANK - 3, -4, -18, BANK + 22, ROAD - 3, 14, 'pier', { k: 40 }); box(BANK + 2, -4, 14, BANK + 22, 27, 26, 'pier', { k: 41 });
box(-420, ROAD - 3, -10, BANK + 26, ROAD, 10, 'deck', { deck: 1 });
box(-420, ROAD, 8.6, BANK + 26, ROAD + 1.4, 10, 'deck'); box(-420, ROAD, -10, BANK + 26, ROAD + 1.4, -8.6, 'deck');
for (let x = X0 + 14; x < BANK + 10; x += BAY * 2) LAMPS.push([x, ROAD, -9.4]);

// Traffic
const bus = (x, z, m, dir) => { box(x, ROAD + 1.5, z, x + 29, ROAD + 13.5, z + 7.5, m, { bus: 1, x0: x, z0: z, L: 29, dir }); box(x + 4, ROAD + 13.5, z + 1.5, x + 22, ROAD + 15, z + 6, 'mat'); for (const w of [4, 21]) box(x + w, ROAD, z + 5.5, x + w + 4, ROAD + 3, z + 7.8, 'ink'); };
const mark = (who, n) => { for (const p of prims.slice(n)) p.who = who; };
if (TRAFFIC) { const n = prims.length; bus(74, -7.4, 'red', 1); mark('bus', n); }
if (TRAFFIC) { const n = prims.length, x = 168, z = -7.5; box(x, ROAD + 2.4, z, x + 18, ROAD + 9, z + 7, 'yellow', { slat: 1 }); ell(x + 9, ROAD + 9, z + 3.5, 8.6, 3.4, 3.4, 'mat'); box(x + 19, ROAD + 1.8, z, x + 26, ROAD + 10.4, z + 7, 'blue', { cab: 1, x0: x + 19 }); for (const w of [2, 7, 20]) box(x + w, ROAD, z + 5, x + w + 3.6, ROAD + 3, z + 7.2, 'ink'); mark('truck', n); }

// ---------- the steel plant on the north bank ----------
const G = LAND;
const F = [172, G, -48]; // blast furnace, the hero of the far bank
cyl(F[0], G, F[2], 13, 12, 10, 'steel'); cyl(F[0], G + 10, F[2], 9.5, 11.5, 12, 'rust', { plate: 1 }); cyl(F[0], G + 22, F[2], 11.5, 6.6, 24, 'rust', { plate: 1 }); cyl(F[0], G + 46, F[2], 6.6, 5, 5, 'steel'); cyl(F[0], G + 51, F[2], 3, 3, 7, 'rust');
for (const [y, r] of [[10, 14.5], [22, 14], [34, 11.5], [46, 9.5]]) cyl(F[0], G + y, F[2], r, r, 1.3, 'steel');
for (const a of [.5, 1.7, 2.9, 4.1, 5.3]) beam([F[0] + Math.cos(a) * 14, G, F[2] + Math.sin(a) * 14], [F[0] + Math.cos(a) * 9, G + 47, F[2] + Math.sin(a) * 9], 1.5, 'steel');
beam([F[0] - 44, G + 2, F[2] + 12], [F[0] - 2, G + 56, F[2] + 2], 4, 'steel', { truss: 1 }); for (let i = 1; i < 5; i++) beam([F[0] - 44 + i * 8.4, G, F[2] + 12 - i * 2], [F[0] - 44 + i * 8.4, G + i * 10.4, F[2] + 12 - i * 2], 1.4, 'steel');
beam([F[0], G + 56, F[2]], [F[0] + 9, G + 65, F[2]], 2.6, 'steel'); beam([F[0] + 9, G + 65, F[2]], [F[0] + 24, G + 38, F[2] + 3], 2.8, 'steel'); cyl(F[0] + 24, G + 16, F[2] + 3, 2.5, 6, 6, 'steel'); cyl(F[0] + 24, G + 22, F[2] + 3, 6, 6, 14, 'steel'); cyl(F[0] + 24, G + 36, F[2] + 3, 6, 2, 4, 'steel'); for (const a of [-4, 4]) beam([F[0] + 24 + a, G, F[2] + 5], [F[0] + 24 + a, G + 20, F[2] + 5], 1.4, 'steel');
[[0, 41], [13, 43], [26, 40]].forEach(([d, h]) => { const x = F[0] + 43 + d, z = F[2] - 8 + d * .1; cyl(x, G, z, 5.2, 5.2, h, 'pale', { band: 13 }); ell(x, G + h, z, 5.2, 4.6, 5.2, 'pale'); cyl(x, G + h + 4, z, 1.2, 1.2, 3, 'steel'); });
beam([F[0] + 12, G + 24, F[2] - 2], [F[0] + 43, G + 24, F[2] - 6], 3, 'rust'); beam([F[0] + 43, G + 32, F[2] - 6], [F[0] + 56, G + 32, F[2] - 6], 2.4, 'rust');
box(F[0] - 26, G, F[2] + 12, F[0] + 8, G + 14, F[2] + 30, 'steel', { cast: 1 }); // cast house
const gable = (x0, x1, z0, z1, h, r, m, o = {}) => { box(x0, G, z0, x1, G + h, z1, m, { shed: 1, x0, ...o }); const zm = (z0 + z1) / 2, L = Math.hypot((z1 - z0) / 2, r) + 1; for (const s of [-1, 1]) { const y = norm([0, (z1 - z0) / 2, s * r]), z = norm([0, -r, s * (z1 - z0) / 2]); prims.push({ t: 0, c: [(x0 + x1) / 2, G + h + r / 2, zm + s * (z1 - z0) / 4], h: [(x1 - x0) / 2 + 1, .7, L / 2], M: [[1, 0, 0], y, z], m: 'roof', corr: 1 }); } box(x0 + 5, G + h + r - .5, zm - 2, x1 - 5, G + h + r + 2.4, zm + 2, m, {}); };
gable(200, 262, -36, -14, 12, 6, 'cream'); gable(272, 340, -52, -24, 14, 7, 'cream'); gable(214, 252, -122, -98, 14, 6, 'steel');
const stack = (x, z, h, r = 3) => { cyl(x, G, z, r + 1.8, r, h, 'pale', { stripe: h }); cyl(x, G + h, z, r + .5, r + .5, 1.4, 'steel'); };
stack(138, -62, 68); stack(154, -70, 56);
const tower = (x, z, r, h) => { const f = t => r * (.66 + .62 * (t - .74) ** 2); for (let i = 0; i < h; i += 2) cyl(x, G + i, z, f(i / h), f((i + 2) / h), 2, 'pale', { rib: 1 }); cyl(x, G + h - .1, z, f(1) - 1.4, f(1) - 1.4, .3, 'ink'); };
tower(274, -88, 21, 46); tower(314, -98, 18, 40);

// Trees: several uneven crowns each, massed along the bank and thinning out.
function tree(x, y, z, s, seed) { cyl(x, y, z, 1.1 * s, .8 * s, 6 * s, 'wood'); const n = 5 + Math.floor(hash(seed, 1) * 4); for (let i = 0; i < n; i++) { const a = hash(seed, i, 2) * 6.28, d = hash(seed, i, 3) * 5 * s, r = (2.8 + hash(seed, i, 4) * 2.8) * s; ell(x + Math.cos(a) * d, y + (6 + hash(seed, i, 5) * 6) * s, z + Math.sin(a) * d * .8, r * 1.15, r * .86, r, hash(seed, 9) > .55 ? 'leafB' : 'leaf', { leafy: seed }); } }

// A tea stall under a red awning at the top of the steps, sized to its customers.
const STALL = [196, 30];
{ const [x, z] = STALL; box(x, G, z, x + 26, G + 20, z + 10, 'cream'); box(x + 2, G + 5, z + 9.6, x + 24, G + 19, z + 10.4, 'gate', { rib: 1 }); box(x, G, z + 10, x + 26, G + 6, z + 15, 'wood'); box(x - 1, G + 6, z + 10, x + 27, G + 7, z + 16, 'mat');
  prims.push({ t: 0, c: [x + 13, G + 22, z + 13], h: [15, .7, 6.5], M: [[1, 0, 0], norm([0, .93, .36]), norm([0, -.36, .93])], m: 'red', awn: 1 }); box(x - 1, G + 20, z - 1, x + 27, G + 22.5, z + 7, 'roof'); for (const k of [-1, 26]) box(x + k, G, z + 18, x + k + 1, G + 20, z + 19, 'wood');
  box(x + 13, G + 3.4, z + 28, x + 33, G + 4.8, z + 31, 'wood'); for (const k of [14, 31]) box(x + k, G, z + 28.6, x + k + 1.4, G + 3.4, z + 30.4, 'wood'); }

// ---------- ground ----------
const bankX = z => BANK + 14 + (z > 0 ? z * .34 : z * -.02) + (fbm(z * .035, 3) - .5) * 26 * cl(Math.abs(z) / 24) , farZ = x => -40 + (fbm(x * .013, 8) - .5) * 44 - cl((x + 100) / 260) * 34;
const isles = [[-150, 82, 58, 9], [-40, 102, 44, 8], [116, 66, 24, 6], [-214, -78, 46, 9], [10, -96, 38, 6]];
function ground(x, z) {
  let h = -6, m = 'sand';
  if (z > 5 && z < 48) { const k = Math.floor(x / BAY); if (OPEN.has(k) && x < BANK) return [LOW + 13 * Math.exp(-(z - 6) / 12) + vn(x * .7, z * .22, k) * 1.2 * cl(z / 9), 'foam']; }
  const north = x - bankX(z); if (north > -8) { const t = Math.min(LAND + (fbm(x * .05, z * .05) - .5) * 2, north * 1.15 + 2); if (t > h) { h = t; m = t > LAND - 4 ? 'grass' : 'stone'; }
    if (north > 4 && Math.abs(z - Math.max(0, x - 170) * .05) < 9.5) return [LAND + 1, Math.abs(z - Math.max(0, x - 170) * .05) > 8 ? 'sand' : 'road'];
    if (Math.abs(z - 66 - (x - 160) * .1) < 13 && north > -8 && h < LAND - 1 && h > -2) return [Math.floor(h / 3) * 3 + 1.5, 'ghat'];
    if (h > LAND - 2 && Math.hypot((x - STALL[0] - 16) / 40, (z - STALL[1] - 22) / 23) + (fbm(x * .09, z * .14, 5) - .5) * .7 < .8) return [h, 'sand'];
    if (north > 20 && Math.abs(z - 40 + Math.sin(x * .04) * 6 - (x - 190) * .28) < 3.4) return [h, 'sand']; }
  const far = farZ(x) - z; if (far > -6 && far < (x > 40 ? 130 : 40)) { const t = Math.min(HIGH + 7 + fbm(x * .03, 4) * 6, HIGH + far * .55); if (t > h) { h = t; m = far < 5 ? 'sand' : 'grass'; } }
  const south = (-x - 262) * .5 + (z - 70) * .42 + (fbm(x * .03, z * .03, 4) - .5) * 26; if (z > 14 && south > -8) { const t = Math.min(15, 2 + south * .8); if (t > h) { h = t; m = south > 5 ? 'grass' : 'sand'; } }
  for (const [ix, iz, a, b] of isles) { const dx = (x - ix) / a, dz = (z - iz) / b, r = 1 - Math.hypot(dx, dz) + (fbm(x * .06, z * .12, ix) - .5) * .9; const base = iz < 0 ? HIGH : LOW, t = base - 1 + r * 4.4; if (r > .1 && t > h) { h = Math.min(base + 2.4, t); m = r > .62 && fbm(x * .1, z * .16, 3) > .46 ? 'grass' : t < base + .5 ? 'wet' : 'sand'; } }
  return [h, m];
}
for (let i = 0; i < 150; i++) { const x = -350 + i * 3.4 + hash(i, 21) * 5; if (x < 128) tree(x, HIGH + 6, farZ(x) - 14 - hash(i, 22) * 14, .75 + vn(x * .03, 5) * .85 + hash(i, 23) * .3, i + 100); }
for (let i = 0; i < 46; i++) { const x = -330 + i * 10 + hash(i, 25) * 9, z = farZ(x) - 8 - hash(i, 26) * 18; if (vn(x * .022, 15) > .48) tree(x, HIGH + 4, z, .7 + hash(i, 27) * .7, i + 300); }
for (let i = 0; i < 74; i++) { const x = 122 + i * 3.6 + hash(i, 28) * 3; tree(x, LAND - 1, -146 - hash(i, 29) * 9, .8 + vn(x * .05, 6) * .8, i + 400); }
[[134, -30, 1.1], [129, -46, .9], [147, -20, .8], [232, 14, 1.2], [246, 20, .9], [262, 2, 1.1], [284, 8, 1.25], [306, 0, 1], [164, -120, 1.3], [186, -124, 1.1], [204, -118, .9], [262, -120, 1.2], [290, -126, 1.3], [330, -8, 1.2]].forEach(([x, z, s], i) => tree(x, LAND - 1, z, s, i + 11));

for (let i = 0; i < 22; i++) tree(84 + i * 4.4 + hash(i, 35) * 3, i < 8 ? HIGH + 6 : LAND - 1, -166 - hash(i, 36) * 16, .62 + hash(i, 37) * .4, i + 600);

// ---------- render ----------
// The scene is a model: a block cut out of a larger world. Boxes are sliced exactly at the edge, other forms stay whole or go.
const within = (x, z) => x >= CUT[0] && x <= CUT[1] && z >= CUT[2] && z <= CUT[3];
for (let i = prims.length; i--;) { const p = prims[i];
  if (p.t === 0 && (!p.M || p.M[0][0] === 1)) { for (const a of p.M ? [0] : [0, 2]) { const lo = Math.max(p.c[a] - p.h[a], CUT[a]), hi = Math.min(p.c[a] + p.h[a], CUT[a + 1]); p.c[a] = (lo + hi) / 2; p.h[a] = (hi - lo) / 2; } if (p.h[0] <= .01 || p.h[2] <= .01 || !within(p.c[0], p.c[2])) prims.splice(i, 1); }
  else if (!within(p.c[0], p.c[2])) prims.splice(i, 1); }
// The two cut faces we can see: turf, then banded earth, and the water where there is any.
function wallHit(o) { let best = null; for (const [a, v, n] of [[2, CUT[3], [0, 0, 1]], [0, CUT[0], [-1, 0, 0]]]) { const t = (v - o[a]) / D[a], P = o.map((c, k) => c + D[k] * t); P[a] = v; if (!within(P[0], P[2]) || P[1] < FLOOR || (best && best[0] < t)) continue; const [h, m] = ground(P[0], P[2]), lv = level(P[2]); if (P[1] <= Math.max(h, lv)) best = [t, P, n, h, lv, m]; } return best; }
function wallLook([, [x, y, z], n, h, lv, m]) {
  const lit = n[2] ? 3 : 1, u = n[2] ? x : z;
  if (m === 'foam') { if (y > -6) return ['sea', cl(lit + (h - y < 1.4 ? 3 : h - y < 4 ? 2 : y > 0 ? 1 : 0), 0, 5)]; h = -6; m = 'sand'; }
  if (y > h) { const d = lv - y; return ['sea', cl(lit + (d < 1.2 ? 2 : d < 3 ? 1 : 0) - (d > 7 ? 1 : 0) + (vn(u * .09, y * .55, 5) > .66 ? 1 : 0), 0, 5)]; }
  const d = h - y; if (d < 1.7 + hash(Math.floor(u / 2), 3, 71) * 2.2) return [m === 'grass' || m === 'road' ? m : 'sand', lit + (d < 1.2 ? 1 : 0)];
  const band = Math.floor((d + fbm(u * .035, 2, 6) * 7) / 4.4), stone = hash(Math.floor((u + (Math.floor(y / 2) % 2) * 2) / 4), Math.floor(y / 2), 72) > .93;
  return ['soil', cl(lit + (stone ? 2 : band % 3 === 1 ? 1 : band % 3 === 2 ? -1 : 0) - (y < FLOOR + 1.6 ? 1 : 0), 0, 5)];
}
const eye = caster(D), toSun = caster(SUN), mirror = caster([D[0], -D[1], D[2]]);
const N = W * H, mat = new Array(N).fill(null), tone = new Int8Array(N), depth = new Float32Array(N).fill(1e9), id = new Array(N).fill(null), pos = new Array(N), nor = new Array(N), over = new Array(N).fill(null), lum = new Float32Array(N);

const calm = new Array(N); // per water pixel, everything that does not move
function groundHit(o) { for (let y = 40; y >= -5; y -= .5) { const t = (y - o[1]) / D[1], x = o[0] + t * D[0], z = o[2] + t * D[2]; if (!within(x, z)) continue; const g = ground(x, z); if (y <= g[0]) return [t, [x, y, z], g[1]]; const lv = z < 5 ? HIGH : LOW; if (y <= lv && y > lv - .5) return [t - (lv - y) / D[1] * -1, [x, lv, z], 'water']; } return null; }

function texture(p, P, n) { // small, deliberate marks; returns a tone offset
  const [x, y, z] = P, top = n[1] > .7;
  switch (p.m) {
    case 'pier': { if (top) return fbm(x * .4, z * .2, p.k) > .66 ? -1 : 1; const lv = z > 0 ? LOW : HIGH, s = vn((x + z) * .45, y * .05, p.k); if (y < lv + 3) return -2; if (Math.abs(y - 12) < .5 || Math.abs(y - 21) < .5) return -1; return s > .72 ? -1 : s < .16 ? 1 : 0; }
    case 'gate': return p.rib ? 1 : (Math.floor(x / 5) !== Math.floor((x + 1) / 5) ? -1 : vn(x * .5, y * .1, 4) > .74 ? -1 : 0);
    case 'rust': return p.plate ? ((Math.floor(y) % 6 === 0 ? -1 : 0) + (vn(x * .5, y * .12, 8) > .7 ? 1 : 0)) : 0;
    case 'roof': return Math.floor(x / 2) % 2 ? 0 : vn(x * .1, z * .1) > .6 ? -1 : 1;
    case 'steel': return p.truss && Math.floor((x + y) / 3) % 2 ? -1 : 0;
    case 'pale': return p.band && Math.floor(y) % p.band === 0 ? -1 : p.rib ? (Math.floor(Math.atan2(n[2], n[0]) * 7) % 2 ? 0 : -.5) : 0;
    default: return 0;
  }
}
function material(p, P, n) {
  if (p.stripe) return P[1] - G > p.stripe - 26 && Math.floor((P[1] - G - p.stripe) / 5.2) % 2 ? 'red' : 'pale';
  if (p.bus) { const y = P[1] - ROAD, x = P[0] - p.x0; if (n[1] > .7) return 'cream'; if (y > 7.4 && y < 11.6 && (Math.abs(n[0]) > .7 || (x > 1.5 && x < p.L - 1.5 && x % 4 > 1))) return 'glass'; if (y > 5 && y < 6.6) return 'cream'; return p.m; }
  if (p.cab && P[1] - ROAD > 6 && P[1] - ROAD < 9 && n[1] < .7) return 'glass';
  if (p.slat && Math.floor((P[1] - ROAD) / 2) % 2 && n[1] < .7) return 'wood';
  if (p.shed && n[2] > .7 && P[1] - G > 5 && P[1] - G < 9 && (P[0] - p.x0) % 7 > 3) return 'glass';
  if (p.awn) return Math.floor(P[0] / 2.5) % 2 ? 'red' : 'cream';
  if (p.deck && n[1] > .7) return 'road';
  return p.m;
}
const streak = P => { const v = vn(P[0] * .9, P[2] * .12 - A.falls * 8, 6, 8); return v > .56 ? 1 : v < .34 ? -2 : -.4; };
function toneOf(P, n, off = 0) { // tone index before edges
  const nl = dot(n, SUN), sh = nl <= .04 || toSun([P[0] + n[0] * .3, P[1] + n[1] * .3, P[2] + n[2] * .3], true);
  if (sh) return cl(1 + (n[1] > .6 ? 1 : 0) + (off < -1 ? -1 : off), 0, 2) | 0;
  return cl(Math.round(3 + (nl > .5 ? .9 : .1) + off), 2, 5);
}
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const u = i + .5 - W / 2 - OX, v = OY - j - .5, o = [0, 1, 2].map(a => R[a] * u + U[a] * v - D[a] * 900), q = j * W + i;
  let h = eye(o), g = groundHit(o), P, n, m, t; const w = wallHit(o);
  if (w && (!g || w[0] <= g[0]) && (!h || h[0] > w[0] + .05 || w[1][1] < w[3])) { [m, t] = wallLook(w); mat[q] = m; tone[q] = t; pos[q] = w[1]; nor[q] = w[2]; depth[q] = w[0]; id[q] = 'wall'; continue; }
  if (h && (!g || h[0] < g[0])) {
    P = o.map((a, k) => a + D[k] * h[0]); n = h[1]; const p = h[2]; m = material(p, P, n);
    if (p.leafy !== undefined) { // leaves in clumps, not smooth balls
      const c = vn(i * .42, j * .5, p.leafy) - .5; n = norm([n[0] + c * 1.5, n[1] + c, n[2] + c * 1.2]); t = toneOf(P, n, c > .27 ? 1 : 0);
    } else t = toneOf(P, n, texture(p, P, n));
    id[q] = p; depth[q] = h[0];
  } else if (g) {
    [, P, m] = g; depth[q] = g[0]; id[q] = m; n = [0, 1, 0];
    if (m === 'water') { [m, t] = water(P, i, j, q); }
    else {
      const e = 1.2, gx = ground(P[0] + e, P[2])[0] - ground(P[0] - e, P[2])[0], gz = ground(P[0], P[2] + e)[0] - ground(P[0], P[2] - e)[0]; n = norm([-gx * .5, 2.4, -gz * .5]);
      let off = 0; const f = fbm(P[0] * .11, P[2] * .2, 2);
      if (m === 'grass') off = f > .62 ? 1 : f < .36 ? -1 : 0; else if (m === 'stone') off = hash(Math.floor(P[0] / 3 + Math.floor(P[1] / 3) * .5), Math.floor(P[1] / 3)) > .7 ? 1 : hash(Math.floor(P[0] / 3), Math.floor(P[1] / 3), 3) > .75 ? -1 : 0;
      else if (m === 'ghat') { n = [0, 1, 0]; off = 0; } else if (m === 'road') off = 0; else if (m === 'foam') off = streak(P); else off = f > .66 ? 1 : f < .3 ? -1 : 0;
      t = toneOf(P, n, off); if (m === 'ghat') t = Math.floor((P[1] + 30) / 3) % 2 ? Math.max(t, 1) + (t > 2 ? 1 : 0) : Math.max(0, t - 2);
    }
  } else continue;
  mat[q] = m; tone[q] = t; pos[q] = P; nor[q] = n;
}

// Water: calm above the gates, broken below. Reflections are traced, then torn by ripples.

function water(P, i, j, q) {
  const [x, y, z] = P, up = z < 5, rip = Math.round((vn(x * .05, z * .5, 3) - .5) * (up ? 1.5 : 5));
  let foam = 0; if (!up) for (const k of OPEN) { const c = k * BAY + BAY / 2, w = 11 + (z - 20) * .3, d = Math.abs(x + (z - 30) * -.12 - c) / w; if (d < 1.3) foam = Math.max(foam, (1.25 - d) * Math.exp(-Math.max(0, z - 40) / 30)); }
  const e = 1.6, edge = ground(x, z + e)[0] > y || ground(x + e, z)[0] > y || ground(x - e, z)[0] > y || ground(x, z - e)[0] > y;
  const shade = toSun([x, y + .2, z], true), r = mirror([x + rip, y + .1, z], false); let seen = null;
  if (r && r[0] < 130 && !r[2].bus && !r[2].slat && !r[2].cab && r[2].m !== 'ink' && (up || r[0] < 44) && hash(j >> 1, Math.floor((i + j * 3) / 15)) > (up ? .1 : .34)) { const Q = [x + rip + r[0] * D[0], y - r[0] * D[1], z + r[0] * D[2]], m = material(r[2], Q, r[1]); seen = [m, toneOf(Q, r[1])]; }
  calm[q] = { x, z, up, foam, edge, shade, seen, b: up ? 5.1 + (-z - 40) / 90 + (fbm(x * .018, z * .07, 6) - .5) * 2.4 : 3.2 + z / 95 + (fbm(x * .03, z * .1, 7) - .5) * 3.2 };
  return waterAt(q);
}
function waterAt(q) {
  const { x, z, up, foam, edge, shade, seen, b } = calm[q], c = A.falls * TAU, g = A.glint * TAU; over[q] = null;
  if (foam) { const fn = fbm(x * .16 + .16 * Math.sin(c), z * .1 + .22 * (1 - Math.cos(c)), 12); if (foam * (.55 + fn) > .56) return ['foam', cl(Math.round(2.2 + foam * 2.4 * fn * 1.4), 1, 5)]; }
  if (edge) return ['water', 7];
  if (seen) { over[q] = seen; return ['water', shade ? 1 : 2]; }
  const glint = vn(x * .11 + .3 * Math.sin(g), z * .9 + .45 * (1 - Math.cos(g)), 14) > (up ? .9 : .86) ? 1 : 0;
  return ['water', cl(Math.round(b - (shade ? 2 : 0)) + glint, 0, 7)];
}

// Edges: light catches near rims, contact darkens what sits just behind.
const T = Int8Array.from(tone);
for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) {
  const q = j * W + i, p = id[q]; if (!p || typeof p === 'string') continue; const a = q - W, b = q + W, l = q - 1, r = q + 1;
  if (nor[q][1] < .6 && nor[a] && id[a] === p && nor[a][1] > .7 && T[q] > 2) tone[q] = Math.min(5, T[q] + 1);
  if (depth[a] - depth[q] > 5 && T[q] > 2 && p.leafy === undefined) tone[q] = Math.min(5, T[q] + 1);
  if (depth[q] - depth[r] > 4 || depth[q] - depth[b] > 5) tone[q] = Math.max(T[q] > 2 ? 2 : 0, T[q] - 1);
}
// Clean single stray pixels into their neighbours.
const rough = Int8Array.from(tone), clean = () => { for (let j = 1; j < H - 1; j++) for (let i = 1; i < W - 1; i++) { const q = j * W + i, m = mat[q], ns = [q - 1, q + 1, q - W, q + W]; if (m && ns.every(k => mat[k] === m && tone[k] !== tone[q]) && ns.filter(k => tone[k] === tone[ns[0]]).length > 2) tone[q] = tone[ns[0]]; } };
clean();
const matB = mat.slice(), toneB = Int8Array.from(tone), overB = over.slice();
function flow() { // water at this moment
  if (!A.falls && !A.glint) { tone.set(toneB); for (let q = 0; q < N; q++) { mat[q] = matB[q]; over[q] = overB[q]; } return; }
  tone.set(rough); for (let q = 0; q < N; q++) if (calm[q] && (A.glint || calm[q].foam)) [mat[q], tone[q]] = waterAt(q); else if (id[q] === 'foam') tone[q] = toneOf(pos[q], nor[q], streak(pos[q]));
  clean();
}
// A light wind: most clumps of leaves sit one pixel over. still.js shows this pose in bands that cross the trees.
function gust() { for (let q = 1; q < N; q++) { const p = id[q - 1]; if (p && p.leafy !== undefined && !FRONT[q] && hash(p.c[0], p.c[1], 7) > .3 && (id[q] === p || depth[q] > depth[q - 1])) { mat[q] = matB[q - 1]; tone[q] = toneB[q - 1]; over[q] = null; pos[q] ??= pos[q - 1]; } } }

// ---------- light at night ----------
const LIGHTS = [...LAMPS.map(([x, y, z]) => [x, y + 13, z + 7, 17, 1.15]), [F[0] - 9, G + 6, F[2] + 38, 36, 1.5, 'fire'], [F[0] - 4, G + 20, F[2] + 16, 24, .8, 'fire'], [F[0] + 4, G + 50, F[2] + 12, 18, .7, 'fire'], [230, G + 12, -8, 24, .8], [300, G + 12, -18, 26, .8], [262, G + 6, -64, 17, .7], [STALL[0] + 17, G + 16, STALL[1] + 33, 31, 1.25, 'lamp'], [146, G + 10, -78, 22, .6]];
const pulse = { get fire() { return 1 + .13 * Math.sin(A.light * TAU); }, get lamp() { return 1 + .05 * Math.sin(A.light * TAU * 2) + .035 * Math.sin(A.light * TAU * 5); } };
function glowAt(P, n) { if (dim) return 0; let s = 0; for (const [x, y, z, r, k0, who] of LIGHTS) { const k = who ? k0 * pulse[who] : k0; const v = [x - P[0], y - P[1], z - P[2]], d = Math.hypot(...v); if (d < r * 2.2) s += k * Math.max(0, .25 + .75 * dot(n, v.map(a => a / d))) * Math.max(0, 1 - d / (r * 1.7)) ** 1.3; } return s * cl((P[1] - LAND + 9) / 8); }

// ---------- hand-placed detail ----------
function details(px, night) {
  const put = (P, m, t, bias = 2) => { if (!within(P[0], P[2])) return; const [x, y, d] = project(P), i = Math.floor(x), j = Math.floor(y); if (i >= 0 && i < W && j >= 0 && j < H && d + 900 < depth[j * W + i] + bias) px(i, j, m, t, P); };
  const tube = (a, b, m, t) => { const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 1.3); for (let k = 0; k <= n; k++) put(a.map((v, i) => v + (b[i] - v) * k / n), m, t); };
  const rail = z => { for (let x = X0 - 60; x < BANK + 14; x += .5) { put([x, ROAD + 5.6, z], 'blue', z > 0 ? 4 : 3); put([x, ROAD + 3.2, z], 'blue', z > 0 ? 3 : 2); } for (let x = X0; x < BANK + 14; x += 9) { for (let y = 1; y <= 6.4; y += .8) { put([x, ROAD + y, z], 'cream', z > 0 ? 5 : 3); put([x + 1, ROAD + y, z], 'cream', z > 0 ? 3 : 2); } put([x, ROAD + 7, z], 'blue', 4); put([x + 1, ROAD + 7, z], 'blue', 3); } };
  rail(-9.3);
  for (const [x, y, z] of LAMPS) { tube([x, y, z], [x, y + 20, z], 'steel', 2); tube([x, y + 20, z], [x + 1, y + 21, z + 7], 'steel', 3); for (const d of [0, 1, 2]) put([x + d, y + 20, z + 7], night ? 'LAMP' : 'cream', 5, 9); if (night) for (const [a, b] of [[-1, 0], [3, 0], [0, -1], [1, -1], [2, -1], [0, 1], [1, 1], [2, 1]]) put([x + a, y + 20 + b * 1.15, z + 7], 'HALO', 5, 9); }
  // Cyclist and walkers with short shadows.
  const person = (x, z, m, s = 0) => { const ROAD = x > BANK + 24 ? ground(x, z)[0] : 38; for (let k = 0; k < 3; k++) put([x - k, ROAD, z - k * .6], 'road', 1); put([x, ROAD + 1, z], 'ink', 1); put([x + s, ROAD + 2, z], 'ink', 2); for (const h of [3, 4, 5]) { put([x, ROAD + h, z], m, 4); put([x + 1, ROAD + h, z], m, 2); } put([x, ROAD + 6.4, z], 'wood', 3); put([x, ROAD + 7.4, z], 'ink', 1); };
  person(-128, -4, 'yellow', 1); person(-122, -3.4, 'red'); person(102, -3, 'cream', 1); person(-20, -6, 'cream');
  if (TRAFFIC) { rider = 'cycle'; const x = 128, z = -2; for (const c of [0, 6]) for (let a = 0; a < 6.28; a += .5) put([x + c + Math.cos(a) * 1.9, ROAD + 2.2 + Math.sin(a) * 1.9, z], 'ink', 1); tube([x, ROAD + 2.4, z], [x + 3, ROAD + 4.6, z], 'red', 3); tube([x + 3, ROAD + 4.6, z], [x + 6, ROAD + 2.4, z], 'red', 3); for (const h of [6, 7, 8]) { put([x + 2, ROAD + h, z], 'cream', 5); put([x + 3, ROAD + h, z], 'cream', 3); } put([x + 4, ROAD + 7, z], 'wood', 3); put([x + 3, ROAD + 9.4, z], 'wood', 3); put([x + 3, ROAD + 10.4, z], 'ink', 1); rider = null; }
  front = FRONT; rail(9.4); front = null;
  if (night && TRAFFIC) { rider = 'truck'; for (const y of [3.4, 4.4]) { put([167.6, ROAD + y, -.4], 'red', 4, 9); put([194.4, ROAD + y, -.4], 'LAMP', 5, 9); } for (let i = 1; i < 11; i++) for (let k = 0; k < 2 + i * .35; k++) if (hash(i, k, 77) > i * .06) put([195 + i, ROAD + .4, -3 + k * 1.4 - i * .2], 'HALO', 5, 4); rider = null; }
  // Thin leaks down the closed gates.
  for (let k = -13; k < 5; k++) if (!OPEN.has(k)) for (let s = 0; s < 2; s++) if (hash(k, s, 41) > .35) { const x = k * BAY + 7 + hash(k, s, 42) * 13; for (let y = 5; y < 8 + hash(k, s, 43) * 12; y += .8) if (hash(y, k) > .15) put([x, y, 2], 'foam', night ? 1 : 3); }
  bank(px, night);
  boat(px, night);
  egrets(px, night);
}
function stamp(px, x, y, rows, key, P) { rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') px(x + i, y + j, ...key[c], P); })); }
const KEY = { a: ['wood', 0], b: ['wood', 1], c: ['wood', 2], d: ['wood', 3], e: ['wood', 4], f: ['wood', 5], m: ['mat', 1], n: ['mat', 2], o: ['mat', 3], p: ['mat', 4], q: ['mat', 5], k: ['ink', 1], s: ['wood', 3], S: ['wood', 4], r: ['red', 2], R: ['red', 4], w: ['cream', 2], C: ['cream', 5], g: ['cream', 3], x: ['water', 0], y: ['water', 1], h: ['cream', 5], l: ['yellow', 4], i: ['ink', 3] };
// The near bank: tea drinkers, a cycle, and cattle on the grass. Lit from the right.
const MAN = ['..kk...', '..kSS..', '..sSS..', '...s...', '.12233.', '.122333', 's122333', 's1223.S', '.s122.S', '..4556.', '..4556.', '..4556.', '..4.56.', '..s..S.'];
const SITR = ['..kk....', '..kSS...', '..sSS...', '..12....', '.1223...', '.12233..', '.122SSh.', '.145566.', '.4455566', '.....456', '.....45.', '.....sS.'];
const SITL = ['....kk..', '...SSk..', '...SSs..', '....23..', '...1233.', '..12233.', '.hSS233.', '.445566.', '4455566.', '445.....', '.45.....', '.sS.....'];
const WOMAN = ['...kk...', '..kkSS..', '..kksS..', '..k1s...', '..1223..', '.S12233.', 'nn12r33.', 'noo12r33', 'nop122r3', '.n1122r3', '..1223r.', '..12233.', '.112233.', '.rrrrrr.', '...s.S..'];
const VENDOR = ['..kk..', '.kSSS.', '.sSSS.', '.ghCh.', 'sghCCS'];
const GRAZE = ['........gCC...........', '.......ghCCCCCCCCC....', '......wghCCCCCCCCCCCC.', '.....wwghhCCCCCCCCCCCg', '....wwwgghhCCCCCCCCChg', '..k.www.wgghhhCCCCCh.g', '.wkwww..wwgggghhhhhh.g', '.wwww...wwwwwwgggghh.w', 'kwwg....wv.wv..wwghg.k', 'wwg.....wv.wv..wv.gg.k', 'gg......wv.wv..wv.gg..', '........wv.wv..wv.gg..', '........ii.ii..ii.ii..'];
const STAND = ['..................h..h.', '.............ee...hddh.', '...ddddddddeeeee.ddeeed', '..cdeeeeeeeeeeeeeedeeke', '.ccdeeeeeeeeeeeeeeeeeee', '.c.ddeeeeeeeeeeeee.deCC', '.c.cdddddeeeeeeeed..dCk', '.c.cccdddddddeeed......', '.b.ccccccccccdddd......', '.b.cb.bc....cb.dd......', '.k.cb.bc....cb.dd......', '...cb.bc....cb.dd......', '...kk.kk....kk.kk......'];
const LIE = ['...............k..k', '..........hC...gCCk', '....ghCCCCCCCghCCkC', '..wghCCCCCCCCChhCCC', '.wwgghhCCCCCCCC.wCg', '.wwwggghhhhCCCCh...', 'vwwwwwwggggghhwwgg.', '.vvvvvwwwwvvv.vvww.'];
const CALF = ['.........d.d', '.eeeee..eeed', 'deeeeeeeeeke', 'c.deeeeee.ee', 'c.cdddeee...', '..cc...de...', '..cb...cd...', '..kk...kk...'];
// Small poses. Pose 0 is the drawing itself.
const lower = (rows, c0, c1, r0, r1) => rows.map((r, j) => [...r].map((c, i) => i < c0 || i > c1 || j < r0 || j > r1 ? c : j > r0 ? rows[j - 1][i] : '.').join('')), redo = (rows, o) => rows.map((r, j) => o[j] !== undefined ? o[j] + r.slice(o[j].length) : r);
const POSE = {
  stand: [STAND, redo(STAND, { 7: 'c..', 8: 'b..', 9: 'b..', 10: 'k..' }), redo(STAND, { 5: 'c..', 6: 'b..', 7: 'k..', 8: '...', 9: '...', 10: '...' })],
  graze: [GRAZE, redo(GRAZE, { 5: '....www.', 6: '..k.www.', 7: '.wkwww..', 8: '.wwww...', 9: 'kwwg....', 10: 'wwg.....', 11: 'gg......' })],
  calf: [CALF, redo(CALF, { 1: 'c', 3: '.', 4: '.' })],
  lie: [LIE, lower(LIE, 15, 18, 0, 5)],
  egret: [['....hh.....', '...hhhll...', '...hh......', '...hh......', '....hh.....', '....hh.....', '..ghhh.....', '.gghhhh....', 'gghhhhh....', 'gghhhhg....', '.ggghg.....', '...i.i.....', '...i.i.....', '...i.i.....'],
    ['...........', '...........', '....hh.....', '...hhhll...', '...hh......', '....hh.....', '..ghhh.....', '.gghhhh....', 'gghhhhh....', 'gghhhhg....', '.ggghg.....', '...i.i.....', '...i.i.....', '...i.i.....'],
    ['...........', '...........', '...........', '...........', '...........', '...........', '..ghhhh....', '.gghhhhhh..', 'gghhhhg.hh.', 'gghhhg...hh', '.ggghg...hh', '...i.i....l', '...i.i....l', '...i.i.....']],
};
function bank(px, night) {
  const key = (top, bot) => ({ ...KEY, 1: [top, 2], 2: [top, 3], 3: [top, 4], 4: [bot, 1], 5: [bot, 2], 6: [bot, 3], h: ['cream', 4], v: ['cream', 1] });
  const at = (X, Z, rows, top = 'cream', bot = 'blue', shade = 1) => {
    const [x, y] = project([X, ground(X, Z)[0], Z]).map(Math.floor), w = rows[0].length;
    if (shade) for (let r = -2; r <= 1; r++) for (let i = -2 + (r === 1 ? 3 : r === -2 ? 2 : 0); i < w - 1 - Math.abs(r) * 2; i++) { const q = (y + r) * W + x + i + (r < 0 ? r : 0); if (mat[q] === 'grass' || mat[q] === 'sand' || mat[q] === 'ghat') px(q % W, y + r, mat[q], mat[q] === 'grass' && Math.abs(r) < 2 && r ? 2 : 1); }
    stamp(px, x, y - rows.length + 1, rows, key(top, bot), [X, ground(X, Z)[0] + 3, Z]);
  };
  const [sx, sz] = STALL;
  { const [x, y] = project([sx + 9, G + 7, sz + 10]).map(Math.floor); stamp(px, x, y - 4, VENDOR, key('cream', 'cream')); stamp(px, x + 9, y - 1, ['.ii.', 'gCCg', '.gg.'], KEY); for (const i of [-5, -3]) px(x + i, y + 1, 'red', 4); }
  at(sx + 1, sz + 27, MAN, 'yellow', 'blue'); at(sx + 14, sz + 32, SITR, 'leaf', 'cream'); at(sx + 25, sz + 32, SITL, 'red', 'steel');
  at(166, 68, WOMAN, 'yellow');
  at(168, 24, POSE.stand[A.stand]); front = FRONT; at(168, 24, STAND.map(r => '...' + r.slice(3)), 'cream', 'blue', 0); front = null; at(201, 94, POSE.graze[A.graze]);
}
function boat(px, night) {
  const [x, y] = project([66, LOW, 88]).map(Math.floor);
  for (let r = 0; r < 9; r++) for (let i = 0; i < 42 - r * 2; i++) if (hash(r, i >> 2, 9) > r * .09) px(x - 22 + i + r + (r % 3 === 1 ? 1 : 0), y + r, 'water', r < 3 ? 0 : 1);
  stamp(px, x - 24, y - 17 + A.boat, [
    '..........................................b.....',
    '....................................kk....b.....',
    '....................................kSS...b.....',
    '....................................SSS..b......',
    '...................................rRRR..b......',
    '...............onnnnm..............rRRRSSb......',
    '............opqppoonnnm............rRR...b......',
    '..........opqqpponpoonnnm..........wCC..b.......',
    'f........opqpqponpponnnmnm..........CCw..b....f.',
    'fe.......pqpqpppnpoononmnm.........wCC..b...fd.',
    '.eed.....oqpqpponpoonnnmnm.........s.S.b..fed..',
    '..eeeed..oppqpaaaaaonnnmnm.........s.S.b.eedc..',
    '...ceeffffffffffffffffffffffffffffffffffeedcc...',
    '....cddeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeddccb....',
    '.....bccddddddddddddddddddddddddddddddccccb.....',
    '.......bbcccccccccccccccccccccccccccccbbb.......',
    '..........abbbbbbbbbbbbbbbbbbbbbbbbbba..........'], KEY);
  if (night) { px(x - 13, y - 7 + A.boat, 'LAMP', 5); px(x - 12, y - 7 + A.boat, 'LAMP', 5); for (const [a, b] of [[-14, -7], [-11, -7], [-13, -8], [-12, -8], [-13, -6], [-12, -6]]) px(x + a, y + b + A.boat, 'HALO', 5); for (let r = 2; r < 9; r += 2) for (let i = 0; i < 5 - (r >> 2); i++) px(x - 14 + i + (r % 4 ? 1 : 0), y + r, 'HALO', 5); }
}
function egrets(px, night) { // standing on the near sandbank
  const [x, y] = project([110, LOW + 2, 68]).map(Math.floor); for (let i = -1; i < 7; i++) px(x + i, y, 'sand', 1); stamp(px, x, y - 13, POSE.egret[A.egret], KEY);
}
// Smoke: rounded masses lit from the right, thinning by whole clumps.
function smoke(px, night) {
  const t = A.smoke, col = (P, n, s, drift, seed) => {
    const [x0, y0] = project(P), at = u => { const a = u / n; return [x0 - a * drift - a * a * drift * .5, y0 - 3 - u * s * 1.05 + a * a * n * s * .35]; };
    for (let k = n - 1; k >= (t ? -1 : 0); k--) {
      const a = (k + t) / n, [cx, yy] = at(k + t), p = at(k), e = at(k + 1), dx = e[0] - p[0], dy = e[1] - p[1], r = s * (.8 + a * 2.1) * (.85 + mix(hash(k, seed), hash(k + 1, seed), t) * .35) * (k < 0 ? t : 1), thin = (a - .45) * 1.5 + (k === n - 1 ? t * .6 : 0);
      const tex = (i, j, fx, fy, q) => t ? mix(vn((i - dx * t) * fx, (j - dy * t) * fy, q), vn((i + dx * (1 - t)) * fx, (j + dy * (1 - t)) * fy, q), t) : vn(i * fx, j * fy, q);
      for (let y = -r; y <= r; y++) for (let x = -r * 1.25; x <= r * 1.25; x++) { const d = (x / r / 1.25) ** 2 + (y / r) ** 2, i = Math.floor(cx + x), j = Math.floor(yy + y); if (d > 1 || i < 0 || i >= W || j < 0 || j >= H) continue; if (thin > 0 && tex(i, j, .28, .34, seed) < thin) continue; const v = x / r * .5 - y / r * .7 + (tex(i, j, .25, .25, seed + 1) - .5) * .7; px(i, j, 'SMOKE', v > .32 ? 3 : v > -.18 ? 2 : v > -.55 ? 1 : 0); }
    } };
  col([138, G + 69, -62], 7, 2.9, 40, 1); col([154, G + 57, -70], 5, 2.6, 34, 2);
}

// ---------- compose ----------
const SMOKE = [['#b9c3cd', '#cdd5da', '#e0e5e5', '#f0f1ec'].map(rgb), ['#2a2d3b', '#343847', '#434757', '#565969'].map(rgb)];
const FRONT = new Uint8Array(N); let air = false, front = null; // what vehicles pass behind
for (let q = 0; q < N; q++) { const p = id[q]; if (p && typeof p !== 'string' && (p.leafy !== undefined ? p.c[2] > -3 && p.c[0] < 252 : pos[q][2] > 1)) FRONT[q] = 1; }
const DONE = [null, null], FIRE = new Uint8Array(N); for (let q = 0; q < N; q++) if (mat[q] && mat[q] !== 'water') { const P = pos[q]; if (LIGHTS.some(([x, y, z, r, , who]) => who && Math.hypot(x - P[0], y - P[1], z - P[2]) < r * 1.7)) FIRE[q] = 1; }
const pack = (img, q) => img[q * 4 + 3] ? 1 << 24 | img[q * 4] << 16 | img[q * 4 + 1] << 8 | img[q * 4 + 2] : 0;
function compose(night) {
  const img = new Uint8ClampedArray(N * 4), set = (q, c) => { img[q * 4] = c[0]; img[q * 4 + 1] = c[1]; img[q * 4 + 2] = c[2]; img[q * 4 + 3] = 255; };
  const colour = (m, t, P, n, i, j) => {
    if (m === 'SMOKE') return SMOKE[night][t]; if (m === 'LAMP') return [255, 236, 176]; if (m === 'HALO') return [232, 146, 64];
    const base = RAMP[m][Math.min(t, RAMP[m].length - 1)]; if (!night) return base;
    if (m === 'glass' && P && P[2] < 12) return hash(Math.floor(P[0] / 5), Math.floor(P[2] / 9)) > .22 ? [255, 190, 92] : moonlit(base);
    const s = P ? glowAt(P, n || [0, .7, .7]) : 0, lv = s + (bay(i, j) - .5) * .045; if (lv > .1 && m !== 'water') return lamplit(RAMP[m][Math.max(n ? 3 : 0, Math.min(5, t + 1))], lv > .7 ? 1.06 : lv > .52 ? .9 : lv > .38 ? .75 : lv > .26 ? .6 : lv > .17 ? .46 : .34);
    return moonlit(base, m === 'foam' ? 1.5 : m === 'water' ? .82 : m === 'grass' ? .8 : m === 'yellow' || m === 'mat' ? 1.5 : t > 2 ? 1.12 : .72);
  };
  const px = (i, j, m, t, P) => { if (i >= 0 && i < W && j >= 0 && j < H && (air || mat[j * W + i])) { const q = j * W + i; set(q, colour(m, t, P || pos[q], null, i, j)); if (front) front[q] = 1; if (cut && rider) cut[rider][q] = pack(img, q); } };
  air = true; smoke(px, night); air = false;
  const done = DONE[night], same = q => done && mat[q] === matB[q] && tone[q] === toneB[q] && over[q] === overB[q] && !(A.light && FIRE[q]);
  for (let q = 0; q < N; q++) if (mat[q]) { if (same(q)) { set(q, [done[q * 3], done[q * 3 + 1], done[q * 3 + 2]]); continue; } const i = q % W, j = q / W | 0; let c = colour(mat[q], tone[q], pos[q], nor[q], i, j); if (over[q]) { const [m, t] = over[q], r = night ? moonlit(RAMP[m][t]) : RAMP[m][Math.max(0, t - 1)], w = RAMP.water[tone[q]], b = night ? moonlit(w, .82) : w; const f = pos[q][2] < 5 ? .5 : .26; c = b.map((v, k) => v * (1 - f) + r[k] * f); } set(q, c); }
  if (!night) { // haze lifts the far bank a step, so the barrage stays the hero
    for (let q = 0; q < N; q++) if (mat[q] && pos[q][2] < -112 && !same(q)) { const k = pos[q][2] < -140 ? .2 : .11; for (let a = 0; a < 3; a++) img[q * 4 + a] += (RAMP.hill[4][a] - img[q * 4 + a]) * k; }
  }
  if (cut) for (let q = 0; q < N; q++) if (id[q] && id[q].who) cut[id[q].who][q] = pack(img, q);
  if (!done) { const k = DONE[night] = new Uint8Array(N * 3); for (let q = 0; q < N; q++) for (let a = 0; a < 3; a++) k[q * 3 + a] = img[q * 4 + a]; }
  if (night) { // furnace mouth, yard lights, reflections
    const dotAt = (P, r = 0) => { if (!within(P[0], P[2])) return; const [x, y, d] = project(P), i = Math.floor(x), j = Math.floor(y); if (i < 1 || i >= W - 1 || j < 1 || j >= H - 1 || d + 900 > depth[j * W + i] + 6) return; set(j * W + i, [255, 238, 184]); if (r) for (const o of [-1, 1, -W, W]) set(j * W + i + o, [236, 150, 66]); };
    for (const P of [[F[0] - 15, G + 23, F[2] + 9], [F[0] + 12, G + 35, F[2] + 8], [F[0] + 24, G + 41, F[2] + 9], [148, G + 9, -70], [258, G + 8, -60], [300, G + 8, -60]]) dotAt(P, 1);
    for (const P of [[138, G + 70, -58], [154, G + 58, -66]]) { const [x, y] = project(P); for (const o of [0, 1]) set(Math.floor(y) * W + Math.floor(x) + o, [255, 92, 72]); }
  }
  { const heat = 1 + (night ? pulse.fire - 1 : 0) * 1.4, [x, y] = project([F[0] - 9, G, F[2] + 30.2]), c = night ? [[255, 226, 140], [255, 164, 66], [214, 92, 48]] : [[255, 208, 122], [240, 140, 66], [190, 84, 58]]; for (let j = 0; j < 9; j++) for (let i = 0; i < 13; i++) { const d = Math.max(Math.abs(i - 6) / 6, (8 - j) / 8); if (d <= 1 && !(j === 0 && (i < 2 || i > 10))) set((Math.floor(y) - 1 - 8 + j - Math.floor(i * .1)) * W + Math.floor(x) - 6 + i, c[d < .5 * heat ? 0 : d < .8 * heat ? 1 : 2]); } }
  details(px, night);
  return img;
}

// ---------- PNG ----------
const crcT = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n >>> 0; }), crc = b => { let c = ~0; for (const v of b) c = crcT[(c ^ v) & 255] ^ c >>> 8; return ~c >>> 0; };
function png(img, w, h, s, bg) {
  const raw = Buffer.alloc((w * s * 4 + 1) * h * s); for (let y = 0; y < h * s; y++) for (let x = 0; x < w * s; x++) { const q = ((y / s | 0) * w + (x / s | 0)) * 4, o = y * (w * s * 4 + 1) + 1 + x * 4, on = img[q + 3]; for (let a = 0; a < 3; a++) raw[o + a] = on ? img[q + a] : bg ? bg[a] : 0; raw[o + 3] = on || bg ? 255 : 0; }
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); }, hd = Buffer.alloc(13); hd.writeUInt32BE(w * s, 0); hd.writeUInt32BE(h * s, 4); hd[8] = 8; hd[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
function indexed(px, w, h) { // px: 0 is clear, otherwise 0x1rrggbb. Past 255 colours, the rarest join their nearest neighbour.
  const uses = new Map(); for (const v of px) if (v) uses.set(v, (uses.get(v) || 0) + 1);
  const ranked = [...uses.keys()].sort((a, b) => uses.get(b) - uses.get(a)), pal = [0, ...ranked.slice(0, 255)], at = new Map(pal.map((v, i) => [v, i])), gap = (a, b) => Math.max(...[16, 8, 0].map(k => Math.abs((a >> k & 255) - (b >> k & 255)))); let moved = 0, worst = 0;
  for (const v of ranked.slice(255)) { let best = 1; for (let i = 2; i < 256; i++) if (gap(pal[i], v) < gap(pal[best], v)) best = i; at.set(v, best); moved += uses.get(v); worst = Math.max(worst, gap(pal[best], v)); }
  if (moved) console.log(moved, 'of', px.filter(v => v).length, 'pixels recoloured, by at most', worst, 'of 255');
  const raw = Buffer.alloc((w + 1) * h), hd = Buffer.alloc(13); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[y * (w + 1) + 1 + x] = at.get(px[y * w + x]);
  const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); }; hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 3;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('PLTE', Buffer.from(pal.flatMap(v => [v >> 16 & 255, v >> 8 & 255, v & 255]))), chunk('tRNS', Buffer.from([0])), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

if (QUICK) for (const [name, n, bg] of [['day', 0, [250, 251, 251]], ['night', 1, [26, 28, 31]]]) put(`quick-durgapur-${name}.png`, png(compose(n), W, H, 1));
else if (TRAFFIC) { // hand the full stills and the vehicles back to the first process
  for (const n of [0, 1]) { cut = Object.fromEntries(RIDERS.map(r => [r, new Int32Array(N)])); dim = true; compose(n); const list = RIDERS.map(r => cut[r]); cut = null; dim = false; DONE[n] = null; const img = compose(n); process.stdout.write(Buffer.from(img.buffer)); for (const v of list) process.stdout.write(Buffer.from(v.buffer)); }
} else {
const out = await busy, full = [0, 1].map(n => { const at = n * N * 16, grab = (T, k) => new T(out.buffer.slice(out.byteOffset + at + k * N * 4, out.byteOffset + at + (k + 1) * N * 4)); return { img: grab(Uint8ClampedArray, 0), riders: RIDERS.map((r, k) => grab(Int32Array, k + 1)) }; });
// ---------- stills, then one strip of frames per moving part ----------
// Earlier parts own the pixels they share with later ones. Values: frame count, and whether poses are whole numbers.
const PARTS = { trees: [1], boat: [2, 1], stand: [3, 1], graze: [2, 1], egret: [3, 1], falls: [16], smoke: [24], light: [16], glint: [12] }, still = [], sheets = [0, 1].map(() => ({ parts: {}, frames: [], owned: new Uint8Array(N) }));
for (const [name, n, bg] of [['day', 0, [250, 251, 251]], ['night', 1, [26, 28, 31]]]) { still[n] = compose(n); const img = full[n].img; put(`durgapur-${name}.png`, png(img, W, H, 1)); }
for (const part in PARTS) {
  const [count, whole] = PARTS[part], shots = [[], []];
  for (let f = 0; f < count; f++) { A = { ...REST, [part]: whole ? f : f / count }; if (part === 'falls' || part === 'glint') flow(); if (part === 'trees') gust(); for (const n of part === 'light' ? [1] : [0, 1]) { const img = compose(n), v = new Int32Array(N); for (let q = 0; q < N; q++) v[q] = img[q * 4 + 3] ? 1 << 24 | img[q * 4] << 16 | img[q * 4 + 1] << 8 | img[q * 4 + 2] : 0; shots[n].push(v); } }
  A = REST; flow();
  sheets.forEach((sheet, n) => {
    if (!shots[n].length) return; const own = []; let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let q = 0; q < N; q++) { const b = still[n][q * 4 + 3] ? 1 << 24 | still[n][q * 4] << 16 | still[n][q * 4 + 1] << 8 | still[n][q * 4 + 2] : 0; if (part !== 'trees' && shots[n][0][q] !== b) throw new Error(part + ' does not start on the still'); if (sheet.owned[q] || shots[n].every(v => v[q] === b)) continue; own.push(q); sheet.owned[q] = 1; x0 = Math.min(x0, q % W); x1 = Math.max(x1, q % W); y0 = Math.min(y0, q / W | 0); y1 = Math.max(y1, q / W | 0); }
    const w = x1 - x0 + 1, h = y1 - y0 + 1; sheet.parts[part] = [x0, y0, w, h, count, 0]; sheet.frames.push([part, w, h, shots[n].map((v, f) => { const o = new Int32Array(w * h); for (const q of own) o[((q / W | 0) - y0) * w + q % W - x0] = v[q]; return o; })]);
  });
}
// Traffic: the empty road to lay down first, each vehicle (with its shadow by day), then whatever stands in front.
sheets.forEach((sheet, n) => {
  const add = (part, v) => { let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let q = 0; q < N; q++) if (v[q]) { x0 = Math.min(x0, q % W); x1 = Math.max(x1, q % W); y0 = Math.min(y0, q / W | 0); y1 = Math.max(y1, q / W | 0); } const w = x1 - x0 + 1, h = y1 - y0 + 1, o = new Int32Array(w * h); for (let j = 0; j < h; j++) o.set(v.subarray((y0 + j) * W + x0, (y0 + j) * W + x0 + w), j * w); sheet.parts[part] = [x0, y0, w, h, 1, 0]; sheet.frames.push([part, w, h, [o]]); };
  const road = new Int32Array(N), near = new Int32Array(N), { img, riders } = full[n], span = riders.map(v => { const c = [...v.keys()].filter(q => v[q]).map(q => q % W); return [Math.min(...c), Math.max(...c)]; });
  for (let q = 0; q < N; q++) {
    const i = q % W, j = q / W | 0, line = 162.4 - .1084 * (i - 320), was = pack(img, q), bare = pack(still[n], q);
    if (was !== bare) { road[q] = bare; if (!n && mat[q] === 'road' && riders.every(v => !v[q])) { const k = span.findIndex(([a, b]) => i > a - 14 && i <= b); if (k >= 0) riders[k][q] = was; } }
    if (FRONT[q] && j > line - 22 && j < line + 9) near[q] = bare;
  }
  add('road', road); RIDERS.forEach((r, k) => add(r, riders[k])); add('near', near);
});
sheets.forEach((sheet, n) => { const w = Math.max(...sheet.frames.map(f => f[1])), h = sheet.frames.reduce((t, f) => t + f[2] * f[3].length, 0), all = new Int32Array(w * h); let y = 0; for (const [part, fw, fh, list] of sheet.frames) { sheet.parts[part][5] = y; for (const o of list) { for (let j = 0; j < fh; j++) all.set(o.subarray(j * fw, (j + 1) * fw), (y + j) * w); y += fh; } } put(`durgapur-${n ? 'night' : 'day'}-moving.png`, indexed([...all], w, h)); });
put('durgapur-moving.js', '// Written by durgapur.mjs. Each part: x, y, width, height, frames, row in the sheet.\nconst MOVING = ' + JSON.stringify({ light: sheets[0].parts, dark: sheets[1].parts }) + ';\n');
console.log(prims.length, 'forms');
}
