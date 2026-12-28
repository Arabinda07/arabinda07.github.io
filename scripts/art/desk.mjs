// The Writing model, a still: a desk with a blank notebook, on a small slab of red oxide floor. Run: node scripts/art/desk.mjs
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const W = 640, H = 250, OY = 170, rad = a => a * Math.PI / 180, cl = (v, a, b) => Math.max(a, Math.min(b, v));
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const bay = (x, y) => ([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5][(y & 3) << 2 | (x & 3)] + .5) / 16;

// The camera and sun of the other two models. X runs right, Y up, Z towards us.
const yaw = rad(13), pit = rad(28), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit);
const R = [cy, 0, sy], U = [sy * sp, cp, -cy * sp], D = [sy * cp, -sp, -cy * cp], SUN = norm([.4, .6, .74]), BULB = [-46, 97, 0];

// 0..2 cool shade, 3..5 warm light
const RAMP = {
  floor: ['#4a2338', '#64293c', '#823440', '#ad4a3f', '#c25a47', '#d67657'], edge: ['#1b1d30', '#25273c', '#32354b', '#474a5b', '#62646d', '#84847f'],
  brick: ['#54253f', '#6d3040', '#8a4044', '#b0583f', '#c9704a', '#e0905f'], mortar: ['#6a5a68', '#80707a', '#98878a', '#c4ab92', '#d6c0a4', '#e8d6ba'],
  wood: ['#38262f', '#523438', '#724840', '#9a6749', '#bd8a5c', '#dcb380'], dark: ['#2b1f2c', '#3e2a33', '#573a3a', '#7a4f3f', '#96664a', '#b5835c'],
  page: ['#8d88a0', '#a9a3b2', '#c5bdc0', '#f0e6cc', '#f8f0dc', '#fffaf0'],
  blue: ['#1c3c74', '#234f95', '#2e66b0', '#4886cb', '#76acdf', '#add1ee'], green: ['#1d3f3c', '#28554b', '#34705c', '#4a9272', '#74b38c', '#a9d3ae'],
  saff: ['#7a4030', '#a15530', '#c46a32', '#e68a3e', '#f4a95c', '#fccb8c'], brass: ['#6d4c44', '#94663f', '#bc8638', '#e5aa3d', '#f3c763', '#fbe297'],
  clay: ['#533447', '#764349', '#944f48', '#b9694a', '#d58a5c', '#edae7c'], tea: ['#4a2f33', '#5f3a34', '#7a4a38', '#a8703f', '#bd8449', '#d09a58'],
  leaf: ['#15303d', '#1f4546', '#2d5c4b', '#558546', '#7ba34f', '#adc068'], cane: ['#5f4a4d', '#80644f', '#a58454', '#cfa961', '#e4c47f', '#f3dca4'],
};
for (const k in RAMP) RAMP[k] = RAMP[k].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));

const prims = [], I = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const box = (x0, y0, z0, x1, y1, z1, m, M = I) => prims.push({ t: 0, c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], h: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], m, M });
const cyl = (x, y, z, r0, r1, H, m) => prims.push({ t: 1, c: [x, y, z], r0, r1, H, m }), ell = (x, y, z, a, b, c, m) => prims.push({ t: 2, c: [x, y, z], r: [a, b, c], m });
const beam = (a, b, w, m) => { const x = norm(b.map((v, i) => v - a[i])), z = norm(Math.abs(x[1]) > .99 ? [1, 0, 0] : [-x[2], 0, x[0]]), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; prims.push({ t: 0, c: a.map((v, i) => (v + b[i]) / 2), h: [Math.hypot(...b.map((v, i) => v - a[i])) / 2, w / 2, w / 2], m, M: [x, y, z] }); };

function hit(p, o, d) {
  const q0 = o.map((v, i) => v - p.c[i]);
  if (p.t === 0) {
    const q = p.M.map(a => dot(a, q0)), e = p.M.map(a => dot(a, d)); let t0 = -1e9, t1 = 1e9, ax = 0;
    for (let i = 0; i < 3; i++) { if (Math.abs(e[i]) < 1e-9) { if (Math.abs(q[i]) > p.h[i]) return null; continue; } const a = (-p.h[i] - q[i]) / e[i], b = (p.h[i] - q[i]) / e[i]; if (Math.min(a, b) > t0) { t0 = Math.min(a, b); ax = i; } t1 = Math.min(t1, Math.max(a, b)); }
    return t0 > t1 || t0 < 1e-3 ? null : [t0, p.M[ax].map(v => v * -Math.sign(e[ax]))];
  }
  if (p.t === 1) {
    const k = (p.r1 - p.r0) / p.H, r = p.r0 + k * q0[1], A = d[0] ** 2 + d[2] ** 2 - (k * d[1]) ** 2, B = q0[0] * d[0] + q0[2] * d[2] - k * d[1] * r, S = B * B - A * (q0[0] ** 2 + q0[2] ** 2 - r * r); let best = null;
    if (S >= 0) { const t = (-B - Math.sqrt(S)) / A, y = q0[1] + t * d[1]; if (t > 1e-3 && y >= 0 && y <= p.H) best = [t, norm([q0[0] + t * d[0], -k * (p.r0 + k * y), q0[2] + t * d[2]])]; }
    const t = (p.H - q0[1]) / d[1]; if (t > 1e-3 && (!best || t < best[0]) && (q0[0] + t * d[0]) ** 2 + (q0[2] + t * d[2]) ** 2 <= p.r1 ** 2) best = [t, [0, 1, 0]];
    return best;
  }
  const a = q0.map((v, i) => v / p.r[i]), b = d.map((v, i) => v / p.r[i]), A = dot(b, b), B = dot(a, b), S = B * B - A * (dot(a, a) - 1); if (S < 0) return null;
  const t = (-B - Math.sqrt(S)) / A; return t > 1e-3 ? [t, norm(a.map((v, i) => (v + t * b[i]) / p.r[i]))] : null;
}
const cast = (o, d, far = 1e9, skip) => { let best = null; for (const p of prims) { if (p === skip) continue; const h = hit(p, o, d); if (h && h[0] < far && (!best || h[0] < best[0])) best = [...h, p]; } return best; };

// ---------- the world ----------
box(-104, -30, -58, 104, 0, 58, 'slab');
for (const [x, z] of [[-66, -22], [-66, 24], [-8, -22]]) box(x, 0, z, x + 6, 50, z + 6, 'dark'); // legs
box(14, 6, -24, 58, 50, 30, 'chest'); box(17, 0, -20, 55, 6, 27, 'dark');
for (const y of [20, 34, 47]) box(18, y - 11, 30, 54, y, 31.5, 'wood'), ell(36, y - 5.5, 32.5, 2.2, 1.6, 1.6, 'brass');
box(-70, 50, -28, 62, 55, 34, 'wood');
// The notebook lies open on a sloped board.
const tilt = rad(24), T = [[1, 0, 0], [0, Math.cos(tilt), Math.sin(tilt)], [0, -Math.sin(tilt), Math.cos(tilt)]], at = (x, y, z) => [x - 3, 65 + y * T[1][1] + z * T[2][1], 7 + y * T[1][2] + z * T[2][2]];
const slab = (x0, y0, z0, x1, y1, z1, m) => { const c = at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); prims.push({ t: 0, c, h: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2], m, M: T }); };
slab(-36, -3, -23, 36, 0, 23, 'dark'); slab(-36, 0, 21, 36, 3, 23, 'dark'); slab(-32, 0, -20, 32, 1.2, 20, 'blue'); slab(-30, 1.2, -18.5, -.6, 4, 18.5, 'page'); slab(.6, 1.2, -18.5, 30, 4, 18.5, 'page');
beam(at(9, 5.4, 10), at(25, 5.4, -4), 2.4, 'edge'); beam(at(6.6, 5.4, 12.1), at(9, 5.4, 10), 1.6, 'brass'); // pen
// Lamp, books and a clay cup of tea
cyl(-55, 55, -16, 8, 6.5, 3, 'brass'); beam([-55, 57, -16], [-59, 84, -18], 2.4, 'brass'); beam([-59, 84, -18], [-49, 103, -5], 2.4, 'brass'); cyl(-48, 94, -2, 12, 5, 12, 'green');
box(38, 55, -22, 60, 60, 2, 'green'); box(37, 60, -21, 58, 64, 1, 'saff'); box(39, 64, -20, 59, 69, 0, 'blue');
cyl(48, 55, 20, 5, 8, 12, 'clay'); cyl(48, 67, 20, 6.2, 6.2, .4, 'tea');
// On the floor: a cane stool, a plant, and first tries that missed the basket
cyl(-24, 0, 40, 15, 11, 12, 'cane'); cyl(-24, 12, 40, 11, 15, 12, 'cane'); cyl(-24, 24, 40, 15, 14, 3, 'saff');
cyl(-88, 0, -36, 9, 12, 17, 'clay'); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 2 + hash(i, 1) * 11; ell(-88 + Math.cos(a) * r, 27 + hash(i, 2) * 30 - r * .4, -36 + Math.sin(a) * r, 5.5, 4, 5.5, 'leaf'); }
cyl(82, 0, 6, 9, 12, 24, 'cane'); ell(82, 25, 6, 7, 5, 7, 'page'); ell(66, 3.4, 42, 4.4, 3.6, 4.4, 'page'); ell(88, 3, 38, 3.8, 3.2, 3.8, 'page');

// ---------- light and texture ----------
function skin(p, n, [x, y, z]) { // material, and a nudge up or down its ramp
  if (p.m === 'slab') {
    if (n[1] > .5) return Math.max(Math.abs(x) - 98, Math.abs(z) - 52) > 0 ? ['floor', 0] : Math.max(Math.abs(x) - 94, Math.abs(z) - 48) > 0 ? ['edge', 0] : ['floor', (hash(Math.floor(x / 9), Math.floor(z / 5)) - .5) * .5];
    if (y > -5) return ['floor', y > -1.2 ? .8 : -.3];
    const row = Math.floor((y + 30) / 6.25), u = (Math.abs(n[2]) > .5 ? x : z) + row % 2 * 8 + 400, course = (y + 30) % 6.25; return course < 1.3 || u % 16 < 1.2 ? ['mortar', -.4] : ['brick', (hash(Math.floor(u / 16), row) - .5) * 1.3];
  }
  if (p.m === 'chest') return ['dark', 0];
  if (p.m === 'wood') return ['wood', n[1] > .5 ? (hash(Math.floor((z + x * .04) / 3), Math.floor(x / 40)) - .5) * 1.1 : -.2];
  if (p.m === 'cane') return ['cane', (Math.floor(y / 2.4) + Math.floor(Math.atan2(z - p.c[2], x - p.c[0]) * 5)) % 2 ? .35 : -.7];
  if (p.m === 'page' && p.t === 0) return ['page', .4]; // blank, on purpose
  if (['green', 'saff', 'blue'].includes(p.m) && p.t === 0 && p.M === I && n[1] < .5 && y > p.c[1] - p.h[1] + 1 && y < p.c[1] + p.h[1] - 1 && n[0] > .5) return ['page', 0];
  return [p.m, 0];
}
const pix = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  if (i < 200 || i > 440 || j < 60) { pix.push(null); continue; } // nothing stands out here
  const a = i + .5 - W / 2, b = OY - j - .5, o = [0, 1, 2].map(k => R[k] * a + U[k] * b - D[k] * 900), h = cast(o, D); if (!h) { pix.push(null); continue; }
  const [t, n, p] = h, at = o.map((v, k) => v + D[k] * t), off = at.map((v, k) => v + n[k] * .05), sun = Math.max(0, dot(n, SUN)), lit = sun > .05 && !cast(off, SUN), to = BULB.map((v, k) => v - off[k]), far = Math.hypot(...to), dir = norm(to), under = p.m === 'green' && p.t === 1;
  pix.push({ t, p, n, lit, sun, at, lamp: under ? .75 : Math.max(0, dot(n, dir)) * (cast(off, dir, far, prims.find(q => q.m === 'green' && q.t === 1)) ? 0 : 1) * cl(2.1 - far / 72, 0, 1.45) });
}
function draw(night) {
  const out = new Uint8Array(W * H * 4);
  pix.forEach((s, q) => {
    if (!s) return; const i = q % W, j = q / W | 0, [m, nudge] = skin(s.p, s.n, s.at), up = pix[q - W], left = pix[q - 1], rim = !up || up.p !== s.p && up.t > s.t + 2 || up.p === s.p && dot(up.n, s.n) < .5 ? .7 : 0, seam = (up && up.p !== s.p && up.t < s.t - 3) || (left && left.p !== s.p && left.t < s.t - 3) ? -.6 : 0;
    const raw = (s.lit ? 3 + s.sun * 2.1 : .6 + s.n[1] * 1.1 + s.n[2] * .4) + nudge + rim + seam + (bay(i, j) - .5) * .35, c = RAMP[m][s.lit ? cl(Math.floor(raw), 3, 5) : cl(Math.floor(raw), 0, 2)];
    let v = c; if (night) { const warm = Math.round((s.lamp + (bay(i, j) - .5) * .16) * 5) / 5, base = RAMP[m][cl(Math.floor(raw), 0, 4)], full = RAMP[m][4]; v = [base[0] * .22 + 9, base[1] * .27 + 11, base[2] * .4 + 20]; if (warm > 0) v = v.map((x, k) => x + full[k] * warm * [.78, .6, .36][k]); }
    out.set([...v.map(x => cl(Math.round(x), 0, 255)), 255], q * 4);
  });
  return out;
}
// ---------- output ----------
const chunk = (name, data) => { const b = Buffer.concat([Buffer.from(name), data]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(data.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([n, b, c]); };
const png = d => { const h = Buffer.alloc(13); h.writeUInt32BE(W); h.writeUInt32BE(H, 4); h.set([8, 6], 8); const rows = Buffer.alloc((W * 4 + 1) * H); for (let j = 0; j < H; j++) rows.set(d.subarray(j * W * 4, (j + 1) * W * 4), j * (W * 4 + 1) + 1); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]); };
for (const night of [false, true]) writeFileSync(new URL(`../../public/art/desk-${night ? 'night' : 'day'}.png`, import.meta.url), png(draw(night)));
let x0 = W, y0 = H, x1 = 0, y1 = 0; pix.forEach((s, q) => { if (s) { x0 = Math.min(x0, q % W); x1 = Math.max(x1, q % W); y0 = Math.min(y0, q / W | 0); y1 = Math.max(y1, q / W | 0); } });
console.log(`--x: ${x0}; --y: ${y0}; --w: ${x1 - x0 + 1}; --h: ${y1 - y0 + 1}; --tall: ${H};`);
