// Plays the small loops drawn by scripts/art/*.mjs over the still. MOVING comes from public/art/*-moving.js. Without it, or with reduced motion, the still stays.
export const scene = (() => {
  const box = document.querySelector('.still'), cv = box.querySelector('canvas'), g = cv.getContext('2d'), root = document.documentElement, name = box.dataset.art;
  // rate: loops, in frames per second. act: now and then, [steps per second, first start, shortest wait, longest wait, poses].
  // ride: traffic, [art pixels per second, length of a lap], so the bridge is often empty.
  // sway: there and back through the poses, in poses per second.
  const { rate, sway = {}, act = {}, ride = {} } = {
    durgapur: {
      rate: { falls: 10, smoke: 5, glint: 4, light: 5, boat: .6 },
      act: { stand: [5, 2, 4, 13, [1, 2, 1, 0, 1, 2, 1]], graze: [5, 4, 4, 13, [1, 1, 1, 0, 0, 1, 1, 1, 1]], egret: [5, 3, 4, 13, [1, 1, 2, 1, 2, 2, 1, 1]] },
      ride: { cycle: [7, 1000], truck: [16, 1400], bus: [16, 1400] },
    },
    launch: {
      sway: { palm: 1.8 },
      rate: { glint: 4, steam: 5 },
      // 60 frames of launch, five seconds of empty pad, then a new rocket fades in.
      act: { launch: [7, 45, 90, 150, [...Array.from({ length: 60 }, (_, i) => i + 1), ...Array(35).fill(60), 61, 61, 62, 62, 63, 63]] },
    },
  }[name] || {};
  const next = Object.fromEntries(Object.entries(act).map(([part, a]) => [part, a[1]])), step = {};
  const moves = typeof MOVING !== 'undefined', reduced = matchMedia('(prefers-reduced-motion: reduce)'), pending = new Set();
  let playing = moves && !reduced.matches, paused = false, seen = false, art = null, t = 0, last = 0, timer = 0, shown = '';

  const mode = () => root.dataset.theme === 'dark' ? 'dark' : 'light';
  const picture = src => { const i = new Image(); i.src = src; return i.decode().then(() => i); };
  const paint = (to, sheet, [x, y, w, h, , row], f = 0, X = x, Y = y) => to.drawImage(sheet, 0, row + f * h, w, h, X, Y, w, h);
  const loops = m => Object.entries(MOVING[m]).filter(([part]) => part !== 'launch' && (rate[part] || sway[part] || act[part] || part === 'kids'));
  async function load(m) {
    const all = MOVING[m], file = `/art/${name}-${m === 'dark' ? 'night' : 'day'}`;
    const [still, sheet] = await Promise.all([picture(file + '.png'), picture(file + '-moving.png')]);
    if (m !== mode() || !playing) return;
    // Cut every moving pixel out of the still, so clear frames really are clear, then lay down the empty road or pad.
    const base = Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height }), b = base.getContext('2d');
    b.drawImage(still, 0, 0); b.globalCompositeOperation = 'destination-out';
    for (const [, p] of loops(m)) for (let f = 0; f < p[4]; f++) paint(b, sheet, p, f);
    if (all.launch) paint(b, sheet, all.launch);
    b.globalCompositeOperation = 'source-over'; paint(b, sheet, all.road);
    art = { m, base, sheet }; shown = ''; draw(); box.classList.add('live'); wake();
  }
  function frame(part, n) {
    if (rate[part]) return Math.floor(t * rate[part]) % n;
    if (sway[part]) { const i = Math.floor(t * sway[part]) % (2 * n - 2); return Math.min(i, 2 * n - 2 - i); }
    if (part === 'kids') return !(step.launch >= 4) || step.launch >= 98 ? 0 : step.launch < 44 ? 1 + (step.launch >> 1) % 2 : 3; // they cheer it up, then wait in the dark for the next
    const [speed, , least, most, poses] = act[part], i = step[part] = Math.floor((t - next[part]) * speed);
    if (i >= poses.length) next[part] = t + least + Math.random() * (most - least);
    return poses[i] || 0;
  }
  const along = (part, [x, , w]) => { const [speed, lap] = ride[part]; return Math.floor((x + w + t * speed) % lap - w); }; // starts where the still has it
  function draw() {
    const all = MOVING[art.m], over = all.launch && frame('launch'), parts = loops(art.m).map(([part, p]) => [p, frame(part, p[4]), part]), wind = Math.floor(t * 4) * 4 % 240, cars = Object.keys(ride).map(part => [all[part], along(part, all[part])]), key = [over, wind, ...[...parts, ...cars].map(p => p[1])].join();
    if (key === shown) return; shown = key;
    g.clearRect(0, 0, cv.width, cv.height); g.drawImage(art.base, 0, 0);
    { const [x, y, w, h, , row] = all.trees; // wind crosses the trees in bands 80 wide
      for (let a = wind - 240; a < x + w; a += 240) { const from = Math.max(a, x), wide = Math.min(a + 80, x + w) - from; if (wide > 0) g.drawImage(art.sheet, from - x, row, wide, h, from, y, wide, h); } }
    const near = ['steam', 'kids']; for (const [p, f, part] of parts) if (!near.includes(part)) paint(g, art.sheet, p, f);
    // The launch passes behind the students; steam only while the rocket waits.
    if (all.launch) { paint(g, art.sheet, all.launch, over); for (const [p, f, part] of parts) if (part === 'kids' || (part === 'steam' && !over)) paint(g, art.sheet, p, f); }
    // The road climbs to the right, and eases down again past the bridge.
    g.save(); g.beginPath(); g.rect(346, 0, 203, cv.height); g.clip(); // where the road meets the cut edges
    for (const [p, to] of cars) if (to < cv.width) paint(g, art.sheet, p, 0, to, p[1] + Math.round((p[0] - to) * .1084 + Math.max(0, to - 486) * .05));
    g.restore();
    if (all.near) paint(g, art.sheet, all.near);
  }
  function tick() { const now = performance.now(); t += Math.min(.2, (now - last) / 1000); last = now; draw(); }
  function wake() {
    const run = playing && seen && !document.hidden, m = mode();
    if (run && !art && !pending.has(m)) {
      pending.add(m);
      load(m).catch(() => {}).finally(() => pending.delete(m)); // the still remains if this fails
    }
    if (run && art && !timer) { last = performance.now(); timer = setInterval(tick, 50); }
    else if ((!run || !art) && timer) { clearInterval(timer); timer = 0; }
  }
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake(); }).observe(box);
  document.addEventListener('visibilitychange', wake);
  return {
    moves, reduced,
    theme() {
      if (!moves) return;
      art = null;
      g.clearRect(0, 0, cv.width, cv.height);
      box.classList.remove('live'); wake();
    },
    preference() { playing = !paused && !reduced.matches; wake(); },
    toggle() { playing = !playing; paused = !playing; wake(); },
    get playing() { return playing; },
  };
})();
