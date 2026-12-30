const catalog = document.querySelector('#catalog'), search = document.querySelector('search');
const input = search.querySelector('input'), output = search.querySelector('output');
const folders = [...catalog.querySelectorAll('details')];
const normalize = text => text.normalize('NFD').replace(/[\u0300-\u036f’'.,:–-]/g, '').toLowerCase().trim();
const rows = folders.map(folder => [...folder.querySelectorAll('button')].map(button => ({
  item: button.parentElement, text: normalize(button.textContent),
})));
search.hidden = false;
input.addEventListener('input', () => {
  const query = normalize(input.value);
  let total = 0;
  folders.forEach((folder, i) => {
    if (!catalog.classList.contains('searching')) folder.dataset.open = String(folder.open);
    let found = 0;
    for (const { item, text } of rows[i]) {
      item.hidden = !text.includes(query);
      if (!item.hidden) found++;
    }
    folder.parentElement.hidden = !found;
    folder.open = query ? !!found : folder.dataset.open === 'true';
    folder.querySelector('summary span').textContent = found;
    total += found;
  });
  catalog.classList.toggle('searching', !!query);
  output.textContent = !query ? '' : total ? `${total} ${total === 1 ? 'match' : 'matches'}` : 'No matches';
});

const now = document.querySelector('#now'), canvas = document.querySelector('.still canvas');
const ctx = canvas.getContext('2d'), reduced = matchMedia('(prefers-reduced-motion: reduce)');
now.hidden = false;

function select(button, animate) {
  const key = button.dataset.pick, entry = catalog.querySelector(`[data-pick="${key}"]`);
  if (entry.getAttribute('aria-pressed') === 'true') return;
  for (const el of document.querySelectorAll('[data-pick][aria-pressed=true]')) el.setAttribute('aria-pressed', 'false');
  for (const el of document.querySelectorAll(`[data-pick="${key}"]`)) el.setAttribute('aria-pressed', 'true');
  now.querySelector('b').textContent = entry.querySelector('b').textContent;
  now.querySelector('span').textContent = [entry.dataset.kind, entry.querySelector('span').textContent].filter(Boolean).join(' · ');
  const [group, index] = key.split('-').map(Number);
  draw(group === 2, index + 7 * group, animate && !reduced.matches);
}

// Project each column onto the same sloping shelf and screen as scripts/art/shelf.mjs.
function draw(book, seed, animate) {
  for (const motion of canvas.getAnimations()) motion.cancel();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const bar = (x, y, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(192 + x, 22 + Math.round(y + 8 - x / 8), 1, h);
  };
  if (book) {
    const color = ['#e95c47', '#49bfc3', '#ffbc62', '#9e87da'][seed % 4];
    // A clothbound book resting open on the chair, with a ribbon down one page.
    for (let x = -17; x <= 17; x++) {
      const page = 100 + x, top = 137 - Math.round(3 * Math.sin(Math.abs(x) / 6));
      bar(page, top, 17, color);
      if (Math.abs(x) === 17) continue;
      bar(page, top, 14, x < 0 ? '#ffedbc' : x ? '#fff9db' : '#b98d64');
      if (Math.abs(x) > 2 && Math.abs(x) < 15) {
        for (let y = 3; y <= 10; y += 3) bar(page, top + y, 1, '#c89b76');
      }
      if (x === 10 || x === 11) bar(page, top + 1, 18, color);
    }
  } else {
    const hue = seed * 137 % 360, sun = 9 + seed % 29;
    for (let x = 0; x < 48; x++) {
      const column = x + 148, height = 3 + (seed + x * 7) % 11;
      bar(column, 94, 35, `hsl(${hue} 55% 42%)`);
      bar(column, 105, 14, `hsl(${hue + 30} 74% 72%)`);
      if (Math.abs(x - sun) < 7) {
        const r = Math.round(Math.sqrt(49 - (x - sun) ** 2));
        bar(column, 106 - r, r * 2, '#fff5bc');
      }
      const roof = 119 - (3 + (seed + Math.floor(x / 5) * 7) % 11);
      bar(column, roof, 120 - roof, '#263151');
      if (x % 5 === 2) for (let y = roof + 2; y < 119; y += 3) bar(column, y, 1, '#ffd279');
      bar(column, 121 + height % 7, 1, '#ffffff66');
    }
  }
  if (animate) canvas.animate(book
    ? { transform: ['translate(-5%, -28%) scale(.4)', 'none'], transformOrigin: ['46% 61%', '46% 61%'] }
    : { clipPath: ['inset(48% 0 51%)', 'inset(0)'] },
    { duration: 200, easing: 'cubic-bezier(.23, 1, .32, 1)' });
}

for (const button of document.querySelectorAll('[data-pick]')) {
  button.disabled = false;
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', event => select(button, event.detail > 0));
}
select(document.querySelector('[data-pick]'), false);
