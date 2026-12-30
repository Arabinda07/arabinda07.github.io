const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const MODELS = ['/', '/work/'], PAGES = [...MODELS, '/writing/', '/shelf/'];
const sourceDir = path.resolve(__dirname, '..');
const rootDir = path.join(sourceDir, 'dist');


function readPngSize(filePath) {
  const buffer = fs.readFileSync(filePath);
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
}

function readPngColorType(filePath) {
  return fs.readFileSync(filePath)[25];
}

function readJpegSize(filePath) {
  const buffer = fs.readFileSync(filePath);
  let offset = 2;
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) throw new Error(`Invalid JPEG marker in ${filePath}`);
    const marker = buffer[offset + 1];
    const length = buffer.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xc3) {
      return {
        width: buffer.readUInt16BE(offset + 7),
        height: buffer.readUInt16BE(offset + 5),
      };
    }
    offset += 2 + length;
  }
  throw new Error(`Could not read JPEG size for ${filePath}`);
}

function readWebpSize(filePath) {
  const buffer = fs.readFileSync(filePath);
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WEBP') {
    throw new Error(`Expected WebP file, got ${filePath}`);
  }

  const chunk = buffer.toString('ascii', 12, 16);
  if (chunk === 'VP8X') {
    return {
      width: buffer.readUIntLE(24, 3) + 1,
      height: buffer.readUIntLE(27, 3) + 1,
    };
  }

  if (chunk === 'VP8 ') {
    return {
      width: buffer.readUInt16LE(26) & 0x3fff,
      height: buffer.readUInt16LE(28) & 0x3fff,
    };
  }

  throw new Error(`Unsupported WebP chunk ${chunk} in ${filePath}`);
}

for (const url of PAGES) test(`only the built site is served and local links resolve on ${url}`, async ({ page, request }) => {
  await page.goto(url);
  for (const hidden of ['/dist/', '/src/pages/index.astro', '/package.json']) {
    expect((await request.get(hidden)).status(), hidden).toBe(404);
  }
  const links = await page.locator('a[href], link[href], img[src], img[srcset]').evaluateAll(nodes =>
    nodes.flatMap(node => [
      node.getAttribute('href') || node.getAttribute('src'),
      ...(node.getAttribute('srcset') || '').split(',').map(item => item.trim().split(/\s+/)[0]),
    ]).filter(Boolean)
  );
  for (const link of new Set(links)) {
    if (!/^[a-z]+:/i.test(link)) {
      const res = await request.get(link), id = link.split('#')[1]; expect(res.ok(), link).toBe(true);
      if (id) expect(await res.text(), link).toContain(`id="${id}"`);
    }
  }
  const sitemap = fs.readFileSync(path.join(rootDir, 'sitemap.xml'), 'utf8');
  for (const [, url] of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    expect((await request.get(new URL(url).pathname)).ok(), url).toBe(true);
  }
});

for (const [url, title, type] of [['/', 'Arabinda Saha | Data Analyst & BI Consultant, India', 'Person'], ['/work/', 'Work | Arabinda Saha, Data Analyst & BI Consultant', 'ItemList']]) test(`head carries search and sharing details on ${url}`, async ({ page }) => {
  await page.goto(url); const full = 'https://arabinda07.github.io' + url, meta = (key) => page.locator(`meta[name="${key}"], meta[property="${key}"]`).getAttribute('content');
  await expect(page).toHaveTitle(title);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', full);
  expect(await meta('robots')).toBe('index, follow'); expect(await meta('og:url')).toBe(full); expect(await meta('og:title')).toBe(title); expect(await meta('twitter:title')).toBe(title);
  expect(await meta('google-site-verification')).toBeTruthy();
  const description = await meta('description'); expect(description).toMatch(/Power BI/); expect(description.length).toBeGreaterThanOrEqual(140); expect(description.length).toBeLessThanOrEqual(170);
  const graph = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent())['@graph']; expect(graph.some((item) => item['@type'] === type)).toBe(true);
  if (type === 'ItemList') { expect(graph[0].itemListElement).toHaveLength(9); return; }
  const person = graph.find((item) => item['@type'] === 'Person'); expect(person.jobTitle).toContain('Data Consultant'); expect(person.image).toBe('https://arabinda07.github.io/assets/profile-1080.webp'); expect(fs.existsSync(path.join(rootDir, 'assets/profile-1080.webp'))).toBe(true);
  expect(graph.map((item) => item['@type'])).toEqual(['Person', 'WebSite', 'ProfilePage']);
});

for (const [url, scene, subject] of [
  ['/', 'durgapur', 'Durgapur Barrage'],
  ['/work/', 'launch', 'Stellar Space Quiz'],
  ['/writing/', 'desk', 'notebook'],
  ['/shelf/', 'shelf', 'bookcase'],
]) test(`sharing images match the page artwork on ${url}`, async ({ page, request }) => {
  await page.goto(url);
  const meta = key => page.locator(`meta[name="${key}"], meta[property="${key}"]`).getAttribute('content');
  expect(await meta('robots')).toBe(url === '/writing/' ? 'noindex, follow' : 'index, follow');
  expect(await meta('twitter:card')).toBe('summary_large_image');
  expect(await meta('og:image:type')).toBe('image/png');
  expect(await meta('og:image:width')).toBe('1200');
  expect(await meta('og:image:height')).toBe('630');
  for (const [key, suffix, height] of [['og', 'og', 630], ['twitter', 'x', 600]]) {
    const file = `assets/${scene}-${suffix}.png`;
    expect(await meta(`${key}:image`)).toBe(`https://arabinda07.github.io/${file}`);
    expect(await meta(`${key}:image:alt`)).toContain(subject);
    const response = await request.get('/' + file);
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toContain('image/png');
    expect(readPngSize(path.join(rootDir, file))).toEqual({ width: 1200, height });
    expect((await response.body()).length).toBeLessThan(140 * 1024);
  }
});

for (const url of PAGES) for (const [width, height] of [[320, 740], [390, 844], [900, 1100], [1279, 800], [1280, 560], [1360, 559], [1360, 700], [1440, 900], [1920, 1080]]) test(`${url} fits at ${width} x ${height}, with every folder open`, async ({ page }) => {
  await page.setViewportSize({ width, height }); await page.goto(url);
  const r = await page.evaluate(async () => {
    document.querySelectorAll('details').forEach((d) => { d.open = true; }); await new Promise((ok) => setTimeout(ok, 400));
    const box = (q) => document.querySelector(q).getBoundingClientRect(), footer = document.querySelector('footer'), fixed = getComputedStyle(footer).position === 'fixed', art = box('.still');
    return { side: document.documentElement.scrollWidth - document.documentElement.clientWidth, fixed, gap: art.left - box('main').right, top: art.top, bottom: innerHeight - footer.getBoundingClientRect().bottom };
  });
  expect(r.side).toBeLessThanOrEqual(0); expect(r.fixed).toBe(width >= 1280 && height >= 560); if (r.fixed) { expect(r.gap).toBeGreaterThanOrEqual(32); expect(r.top).toBeGreaterThanOrEqual(0); expect(r.bottom).toBeGreaterThanOrEqual(24); }
});

test('the visible floors and controls stay aligned across tabs', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const tracks = [['clock', 92, 0], ['theme', 100, 108], ['motion', 48, 224]];
  let start;
  for (const url of PAGES) {
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    const art = await page.locator('.still').boundingBox();
    const floor = art.y + art.height - (url === '/shelf/' ? 2 : 0);
    expect.soft(floor, url).toBe(url === '/writing/' ? 679 : 695);
    start ??= (await page.locator('#clock').boundingBox()).x;
    for (const [id, width, offset] of tracks) {
      if (id === 'motion' && !MODELS.includes(url)) continue;
      const box = await page.locator('#' + id).boundingBox();
      expect.soft(box.x, id).toBe(start + offset);
      expect.soft(box.width, id).toBe(width);
      expect.soft(box.y + box.height / 2, id).toBe(777);
    }
    if (url === '/shelf/') {
      await page.getByRole('searchbox').fill('strangelove');
      await page.locator('#catalog button:visible').first().click();
      expect(await page.locator('#now b').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    }
  }
});

test('high-density phone shows the whole model without clipping', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 320, height: 740 }, deviceScaleFactor: 2 });
  for (const url of PAGES) {
    await page.goto(url);
    const model = await page.locator('.still').boundingBox();
    expect.soft(model.x, url).toBeGreaterThanOrEqual(0);
    expect.soft(model.x + model.width, url).toBeLessThanOrEqual(320);
  }
  await page.close();
});

test('a stacked launch cannot paint over the projects or contact links', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.clock.install();
  await page.goto('/work/');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.waitForSelector('.still.live');
  const strip = await page.locator('main').boundingBox();
  const clip = { x: strip.x, y: 0, width: strip.width, height: Math.floor(strip.y + strip.height + 16) };
  const before = await page.screenshot({ clip });
  await page.clock.runFor(50500);
  expect((await page.screenshot({ clip })).equals(before)).toBe(true);
});

const canvas = (page) => page.evaluate(() => { const c = document.querySelector('.still canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (const v of d) h = Math.imul(h, 31) + v | 0; return h; });
for (const url of MODELS) for (const theme of ['light', 'dark']) test(`the model on ${url} plays and pauses in ${theme}`, async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.addInitScript((t) => localStorage.setItem('arabinda-theme', t), theme); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto(url); await page.waitForSelector('.still.live');
  const first = await canvas(page); await expect.poll(() => canvas(page)).not.toBe(first);
  await page.getByRole('button', { name: 'Pause' }).click(); await page.waitForTimeout(120); const held = await canvas(page); await page.waitForTimeout(500); expect(await canvas(page)).toBe(held);
  await page.getByRole('button', { name: 'Play' }).click(); await expect.poll(() => canvas(page)).not.toBe(held); expect(errors).toEqual([]);
});

test('the rocket leaves about 45 seconds in, and a new one takes its place', async ({ page }) => {
  await page.clock.install(); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/work/'); await page.waitForSelector('.still.live');
  const ready = () => page.evaluate(() => { const [r, , , a] = document.querySelector('.still canvas').getContext('2d').getImageData(326, 185, 1, 1).data; return r > 200 && a > 0; });
  await page.clock.runFor(40000); expect(await ready()).toBe(true); await page.clock.runFor(12000); expect(await ready()).toBe(false); await page.clock.runFor(13000); expect(await ready()).toBe(true);
});

test('reduced motion keeps the still picture', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.setViewportSize({ width: 1440, height: 900 }); await page.goto('/work/'); await page.waitForTimeout(600);
  await expect(page.locator('.still.live')).toHaveCount(0); await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  expect(await page.locator('.still canvas').evaluate((c) => getComputedStyle(c).backgroundImage)).toContain('/art/launch-day.png');
});

test('the theme switches, is remembered on both pages, and text stays readable', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' }); await page.goto('/');
  const contrast = () => page.evaluate(() => { const css = getComputedStyle(document.documentElement), lum = (n) => { const [r, g, b] = css.getPropertyValue(n).trim().match(/[0-9a-f]{2}/gi).map((h) => { const c = parseInt(h, 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; }, bg = lum('--bg'); return ['--text', '--strong', '--quiet', '--accent'].map((n) => { const l = lum(n); return (Math.max(l, bg) + .05) / (Math.min(l, bg) + .05); }); });
  for (const ratio of await contrast()) expect(ratio).toBeGreaterThanOrEqual(4.5);
  await page.getByRole('button', { name: 'Switch to night' }).click(); await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark'); await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#1a1c1f');
  for (const ratio of await contrast()) expect(ratio).toBeGreaterThanOrEqual(4.5);
  await page.getByRole('link', { name: 'Work', exact: true }).click(); await expect(page).toHaveURL(/\/work\/$/); await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark'); await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#1a1c1f');
});

test('Writing is an honest empty page: a still, no Pause, hidden from search', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); await page.emulateMedia({ colorScheme: 'light' }); await page.goto('/'); await page.getByRole('link', { name: 'Writing', exact: true }).click(); await expect(page).toHaveURL(/\/writing\/$/);
  await expect(page.getByText('Nothing here yet.')).toBeVisible(); await expect(page.locator('#motion')).toBeHidden(); await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
  const art = () => page.locator('.still canvas').evaluate((c) => getComputedStyle(c).backgroundImage); expect(await art()).toContain('desk-day.png'); await page.getByRole('button', { name: 'Switch to night' }).click(); expect(await art()).toContain('desk-night.png'); expect(errors).toEqual([]);
});

test('Shelf search marks focus on the underline without moving the results', async ({ page }) => {
  await page.goto('/shelf/');
  const field = page.getByRole('searchbox'), line = page.locator('search');
  await expect(field).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const top = async () => (await page.locator('#catalog').boundingBox()).y;
  const y = await top();
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme });
    const idle = await line.evaluate(el => getComputedStyle(el).borderBottomColor);
    await field.click();
    await field.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await expect(field).toBeFocused();
    await expect(field).toHaveCSS('outline-style', 'none');
    await expect(line).not.toHaveCSS('border-bottom-color', idle);
    await expect(line).toHaveCSS('border-bottom-width', '2px');
    expect(await top()).toBe(y);
    await field.blur();
    await expect(line).toHaveCSS('border-bottom-color', idle);
  }
});

test('Shelf links the selections, searchable index and room', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.getByRole('link', { name: 'Shelf' }).click();
  await expect(page.locator('nav [aria-current]')).toHaveText('Shelf');
  const search = page.getByRole('searchbox'), current = page.locator('#now');
  const first = await canvas(page);
  await page.getByRole('button', { name: 'Exhalation', exact: true }).press('Enter');
  await expect(current).toContainText('Ted Chiang');
  expect(await canvas(page)).not.toEqual(first);
  expect(await page.locator('.still canvas').evaluate(c => c.getAnimations().length)).toBe(0);
  await search.fill('chiang');
  await expect(page.locator('#catalog button:visible')).toHaveCount(1);
  await expect(page.locator('#catalog button:visible')).toHaveAttribute('aria-pressed', 'true');
  await search.fill('garcia');
  await expect(page.locator('#catalog button:visible')).toContainText('García Márquez');
  await search.fill('no such title');
  await expect(page.locator('output')).toHaveText('No matches');
  await search.fill('blade runner');
  await expect(page.locator('#catalog button:visible')).toHaveCount(2);
  await page.getByText('Blade Runner 2049', { exact: true }).click();
  await expect(current).toContainText('Film · 2017');
  await search.clear();
  await expect(page.locator('#catalog details[open]')).toHaveCount(0);
  await expect(page.locator('#catalog')).not.toContainText(/filelist|[A-Z]:\\|\.mkv|\.pdf|\.epub/i);
});

test('Shelf is browsable without scripts', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto('/shelf/');
  await expect(page.locator('.description')).toContainText('A reading corner in Durgapur');
  await expect(page.locator('.description')).toHaveCSS('height', '48px');
  await expect(page.getByRole('searchbox')).toHaveCount(0);
  await page.locator('summary').filter({ hasText: 'TV series' }).click();
  await expect(page.getByText('When Life Gives You Tangerines')).toBeVisible();
  await page.close();
});

for (const url of PAGES) test(`contact icons on ${url} have names and full-size targets`, async ({ page }) => {
  await page.goto(url); const icons = page.locator('#contact a'); await expect(icons).toHaveCount(4);
  for (const [i, name] of ['Email', 'LinkedIn', 'GitHub', 'Résumé'].entries()) { await expect(icons.nth(i)).toHaveAccessibleName(name); const b = await icons.nth(i).boundingBox(); expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44); }
});

for (const width of [390, 1440]) test(`nothing jumps between tabs, before the script, or when labels change at ${width}`, async ({ page, browser }) => {
  await page.setViewportSize({ width, height: 900 });
  const x = (q) => page.locator(q).evaluateAll((all) => all.map((el) => { const r = document.createRange(); r.selectNodeContents(el); const b = r.getBoundingClientRect(); return [b.x, b.y + scrollY, b.width].map((n) => Math.round(n * 10) / 10); }));
  await page.goto('/'); await page.evaluate(() => document.fonts.ready); const tabs = await x('nav a'), still = await page.locator('.still').boundingBox();
  await page.locator('summary.row').first().click(); expect(await x('nav a')).toEqual(tabs);
  const buttons = await page.locator('.caption button').evaluateAll((all) => all.map((b) => b.offsetWidth)); await page.locator('#theme').click(); await page.locator('#motion').click();
  expect(await page.locator('.caption button').evaluateAll((all) => all.map((b) => b.offsetWidth))).toEqual(buttons);
  for (const url of PAGES.slice(1)) { await page.goto(url); await page.evaluate(() => document.fonts.ready); expect(await x('nav a'), url).toEqual(tabs); }
  expect(await page.locator('html').evaluate((el) => getComputedStyle(el).scrollbarGutter)).toBe('stable');
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width, height: 900 } }), bare = await context.newPage(); await bare.goto('http://127.0.0.1:4173/'); expect((await bare.locator('.still').boundingBox()).y).toBeCloseTo(still.y, 0); await context.close();
});

for (const url of MODELS) for (const width of [390, 1100, 1440]) test(`a clicked row on ${url} stays under the pointer at ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 800 }); await page.goto(url); const rows = page.locator('summary'), top = (row) => row.evaluate((el) => el.getBoundingClientRect().top);
  for (const row of [rows.last(), page.locator('.folder').last()]) { // from the end of the page, where closing used to drag everything down
    await page.evaluate(() => scrollTo(0, 1e6)); await row.evaluate((el) => { if (el.getBoundingClientRect().top < 20) scrollBy(0, el.getBoundingClientRect().top - 20); }); await page.waitForTimeout(80);
    for (let i = 0; i < 2; i++) { const box = await row.boundingBox(), y = await top(row); await page.mouse.click(box.x + 40, box.y + 12); for (let t = 0; t < 4; t++) { await page.waitForTimeout(100); expect(Math.abs(await top(row) - y)).toBeLessThan(1); } }
  }
  await page.evaluate(() => scrollTo(0, 0)); await expect.poll(() => page.evaluate(() => document.body.style.minHeight)).toBe(''); // the spare length is given back
});

for (const url of PAGES) test(`a tap on ${url} leaves no box: no browser flash, no ring`, async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), page = await context.newPage(); await page.goto('http://127.0.0.1:4173' + url);
  await page.evaluate(() => addEventListener('click', (e) => e.target.closest('a') && e.preventDefault(), true));
  for (const el of (await page.locator('a, button, summary').all()).reverse()) { if (!await el.isVisible()) continue; await el.tap(); expect(await el.evaluate((n) => { const c = getComputedStyle(n); return [c.webkitTapHighlightColor, c.outlineStyle]; })).toEqual(['rgba(0, 0, 0, 0)', 'none']); }
  await context.close();
});

for (const width of [390, 1440]) test(`folder lines stay one level and never run beside open content at ${width}`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 }); await page.goto('/work/'); await page.evaluate(() => { document.querySelectorAll('.tree ul details').forEach((d) => { d.open = true; }); });
  const lines = () => page.evaluate(() => [...document.querySelectorAll('.tree li')].map((li) => [li.parentElement.classList.contains('tree'), ...['::before', '::after'].map((p) => { const c = getComputedStyle(li, p); return c.content === 'none' || c.display === 'none' ? 0 : parseFloat(c.height); }), li.querySelector('summary').offsetHeight]));
  for (const [folder, down, turn, row] of await lines()) { expect(down).toBe(0); if (folder) expect(turn).toBe(0); else { expect(turn).toBeGreaterThan(8); expect(turn).toBeLessThan(row); } }
  await page.evaluate(() => { document.querySelectorAll('.tree ul details').forEach((d) => { d.open = false; }); }); await page.waitForTimeout(400);
  for (const [, down, , row] of await lines()) expect(down).toBeLessThanOrEqual(row + 1);
});

test('a link from Home opens its project on Work', async ({ page }) => {
  await page.goto('/'); await page.getByRole('link', { name: 'Reflections' }).click(); await expect(page).toHaveURL(/\/work\/#reflections$/);
  await expect(page.locator('#reflections')).toHaveAttribute('open', ''); await expect(page.locator('#reflections')).toBeInViewport();
});

test('the photo fan opens from the keyboard, with a visible focus ring', async ({ page }) => {
  await page.goto('/'); await page.keyboard.press('Tab'); const fan = page.getByRole('button', { name: 'Fan out photos' }); await expect(fan).toBeFocused();
  expect(await fan.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid'); await page.keyboard.press('Enter'); await expect(fan).toHaveAttribute('aria-expanded', 'true');
});

test('each page has one heading, readable without script, and no images fail', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false }), page = await context.newPage();
  for (const [url, name] of [['/', 'Arabinda Saha'], ['/work/', 'Work'], ['/writing/', 'Writing']]) { await page.goto('http://127.0.0.1:4173' + url); await expect(page.locator('h1')).toHaveCount(1); await expect(page.locator('h1')).toHaveText(name); await expect(page.locator('.row, main > p').first()).toBeVisible(); await expect(page.locator('.caption button:visible')).toHaveCount(0); }
  await context.close();
  const live = await browser.newPage(); await live.goto('http://127.0.0.1:4173/work/'); await live.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); document.querySelectorAll('img').forEach((i) => { i.loading = 'eager'; }); });
  await expect.poll(() => live.evaluate(() => [...document.images].filter((i) => !i.complete || !i.naturalWidth).map((i) => i.src))).toEqual([]); await live.close();
});

test('planned web assets and SEO files exist', async () => {
  const expectedFiles = [
    'favicon.ico',
    'site.webmanifest',
    'robots.txt',
    'sitemap.xml',
    'profile.md',
    'assets/favicon-16x16.png',
    'assets/favicon-32x32.png',
    'assets/favicon-96x96.png',
    'assets/apple-touch-icon.png',
    'assets/android-chrome-192x192.png',
    'assets/android-chrome-512x512.png',
    'assets/brand-source.svg',
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_20 PM (1).png',
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_20 PM (2).png',
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_20 PM (3).png',
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_22 PM (4).png',
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_23 PM (5).png',
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_25 PM (6).png',
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_26 PM (7).png',
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_27 PM (8).png',
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_29 PM (9).png',
    'assets/Profile picture.png',
    'assets/profile-540.webp',
    'assets/profile-1080.webp',
    'assets/og-image.png',
    'assets/og-image.jpg',
    'assets/twitter-image.png',
    'assets/twitter-image.jpg',
  ];

  for (const file of expectedFiles) {
    const original = file.startsWith('assets/photos/') || ['assets/brand-source.svg', 'assets/Profile picture.png'].includes(file);
    const absolutePath = path.join(original ? sourceDir : rootDir, file);
    if (original) expect(fs.existsSync(path.join(rootDir, file))).toBe(false);
    expect(fs.existsSync(absolutePath), `${file} should exist`).toBe(true);
    expect(fs.statSync(absolutePath).size, `${file} should not be empty`).toBeGreaterThan(0);
  }

  const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'site.webmanifest'), 'utf8'));
  expect(manifest.theme_color).toBe('#fafbfb');
  expect(manifest.background_color).toBe('#fafbfb');
  expect(manifest.icons.map((icon) => icon.src)).toEqual(
    expect.arrayContaining([
      'assets/android-chrome-192x192.png',
      'assets/android-chrome-512x512.png',
    ])
  );
  expect(manifest.description).toContain('Data Analyst & BI / Data Consultant in India');
  expect(manifest.description).toContain('selected web/product work');

  const expectedDimensions = {
    'assets/favicon-16x16.png': [16, 16],
    'assets/favicon-32x32.png': [32, 32],
    'assets/favicon-96x96.png': [96, 96],
    'assets/apple-touch-icon.png': [180, 180],
    'assets/android-chrome-192x192.png': [192, 192],
    'assets/android-chrome-512x512.png': [512, 512],
    'assets/Profile picture.png': [1080, 1080],
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_20 PM (1).png': [1254, 1254],
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_20 PM (2).png': [1254, 1254],
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_20 PM (3).png': [1254, 1254],
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_22 PM (4).png': [1254, 1254],
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_23 PM (5).png': [1254, 1254],
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_25 PM (6).png': [1254, 1254],
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_26 PM (7).png': [1254, 1254],
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_27 PM (8).png': [1731, 909],
    'assets/photos/ChatGPT Image May 31, 2026, 12_53_29 PM (9).png': [1734, 907],
    'assets/og-image.png': [1200, 630],
    'assets/twitter-image.png': [1200, 675],
  };

  for (const [file, [width, height]] of Object.entries(expectedDimensions)) {
    expect(readPngSize(path.join(file.startsWith('assets/photos/') || file === 'assets/Profile picture.png' ? sourceDir : rootDir, file))).toEqual({ width, height });
  }

  expect(readPngColorType(path.join(sourceDir, 'assets/Profile picture.png'))).toBe(6);
  expect(readWebpSize(path.join(rootDir, 'assets/profile-540.webp'))).toEqual({ width: 540, height: 540 });
  expect(readWebpSize(path.join(rootDir, 'assets/profile-1080.webp'))).toEqual({ width: 1080, height: 1080 });
  expect(readJpegSize(path.join(rootDir, 'assets/og-image.jpg'))).toEqual({ width: 1200, height: 630 });
  expect(readJpegSize(path.join(rootDir, 'assets/twitter-image.jpg'))).toEqual({ width: 1200, height: 675 });
  expect(fs.statSync(path.join(rootDir, 'assets/profile-540.webp')).size).toBeLessThan(40 * 1024);
  expect(fs.statSync(path.join(rootDir, 'assets/profile-1080.webp')).size).toBeLessThan(90 * 1024);
  expect(fs.statSync(path.join(rootDir, 'assets/og-image.jpg')).size).toBeLessThan(140 * 1024);
  expect(fs.statSync(path.join(rootDir, 'assets/twitter-image.jpg')).size).toBeLessThan(140 * 1024);
});

test('web assets retire the old AS monogram language', async () => {
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const brandSource = fs.readFileSync(path.join(sourceDir, 'assets', 'brand-source.svg'), 'utf8');

  expect(html).not.toMatch(/AS monogram|BI & Data Analyst|decision-lattice/i);
  expect(brandSource).not.toMatch(/>AS<|AS monogram|BI & Data Analyst|decision-lattice/i);
});

test('published work assets only include optimized webp images', async () => {
  const workRoot = path.join(rootDir, 'assets', 'work-photos');
  const files = [];

  function collectFiles(directory) {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const fullPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        collectFiles(fullPath);
      } else {
        files.push(fullPath);
      }
    }
  }

  collectFiles(workRoot);
  expect(files.length).toBeGreaterThan(0);

  const unoptimizedFiles = files
    .filter((file) => !file.includes(`${path.sep}optimized${path.sep}`) || path.extname(file).toLowerCase() !== '.webp')
    .map((file) => path.relative(rootDir, file));

  expect(unoptimizedFiles).toEqual([]);
});

test('AI-readable and sitemap files match current SEO positioning', async () => {
  const publicContentFiles = [
    'index.html',
    'sitemap.xml',
    'sitemap.xsl',
    'llms.txt',
    'profile.md',
    'PRODUCT.md',
    'DESIGN.md',
    'README.md',
    'site.webmanifest',
    'robots.txt',
  ];
  for (const file of publicContentFiles) {
    const fileText = fs.readFileSync(path.join(['PRODUCT.md', 'DESIGN.md', 'README.md'].includes(file) ? sourceDir : rootDir, file), 'utf8');
    expect(fileText, `${file} should not use the stale sitemap title`).not.toContain('Data Systems Consultant');
  }

  const llmsText = fs.readFileSync(path.join(rootDir, 'llms.txt'), 'utf8');
  expect(llmsText).toContain('Data Analyst & BI Consultant');
  expect(llmsText).toContain('Best-fit opportunities');
  expect(llmsText).toContain('Who Arabinda Saha is');
  expect(llmsText).toContain('Verified proof');
  expect(llmsText).toContain('Core skills and tools');
  expect(llmsText).toContain('Business Intelligence Analyst');
  expect(llmsText).toContain('Data Consultant');
  expect(llmsText).toContain('Delhi, Bengaluru, Hyderabad, Mumbai, Pune, Gurugram, Kolkata');
  expect(llmsText).toContain('LKS Internal Performance Dashboard Work');
  expect(llmsText).toContain('Selected web and product showcases');
  expect(llmsText).toContain('Shubho Biye: Bengali Wedding Planner');
  expect(llmsText).toContain('Reflections: Private Writing Journal');
  expect(llmsText).toContain('Parichay: Private Intro Page Studio');
  expect(llmsText).toContain('Study App: Guided Online Tuition Platform');
  expect(llmsText).toContain('Interpretation guardrails');
  expect(llmsText).toContain('primary proof layer');
  expect(llmsText).toContain('Fine Arts');
  expect(llmsText).not.toContain('LKS Internal Dashboard Work - Confidential / Anonymized');
  expect(llmsText).not.toContain('LKS Internal Dashboard Work — Confidential / Anonymized');
  expect(llmsText).not.toContain('Product Operations & Data Consultant');
  expect(llmsText).not.toContain('Target-stack positioning');

  const profileText = fs.readFileSync(path.join(rootDir, 'profile.md'), 'utf8');
  expect(profileText).toContain('What does Arabinda Saha do?');
  expect(profileText).toContain('Data Analyst and Business Intelligence professional');
  expect(profileText).toContain('Data Consultant');
  expect(profileText).toContain('Tableau');
  expect(profileText).toContain('Power Query');
  expect(profileText).toContain('Power BI Developer');
  expect(profileText).toContain('verified proof');
  expect(profileText).toContain('Bloom');
  expect(profileText).toContain('What selected web and product showcases are public?');
  expect(profileText).toContain('Shubho Biye');
  expect(profileText).toContain('Reflections');
  expect(profileText).toContain('Parichay');
  expect(profileText).toContain('Study App');
  expect(profileText).toContain('primary proof layer');
  expect(profileText).not.toContain('reducing cloud infrastructure compute overhead by an estimated 20%');
  expect(profileText).not.toContain('Eliminated reporting discrepancies across business units');

  const sitemap = fs.readFileSync(path.join(rootDir, 'sitemap.xml'), 'utf8');
  const sitemapXsl = fs.readFileSync(path.join(rootDir, 'sitemap.xsl'), 'utf8');
  expect(sitemap).toContain('<lastmod>2026-12-02</lastmod>');
  expect(sitemap).not.toContain('<lastmod>2026-05-24</lastmod>');
  expect((sitemap.match(/<url>/g) || []).length).toBe(6);
  expect(sitemap).toContain('<loc>https://arabinda07.github.io/shelf/</loc>');
  expect(sitemap).toContain('<loc>https://arabinda07.github.io/work/</loc>');
  expect(sitemap).toContain('<loc>https://arabinda07.github.io/</loc>');
  expect(sitemap).toContain('<loc>https://arabinda07.github.io/llms.txt</loc>');
  expect(sitemap).toContain('<loc>https://arabinda07.github.io/profile.md</loc>');
  expect(sitemap).toContain('<loc>https://arabinda07.github.io/okf/index.md</loc>');
  expect(sitemap).not.toContain('dulhan-dream-desk.vercel.app');
  expect(sitemap).not.toContain('reflections-sanctuary.space');
  expect(sitemap).not.toContain('parichay-your-story.vercel.app');
  expect(sitemapXsl).toContain('Arabinda Saha — Data Analyst &amp; BI / Data Consultant');
  expect(sitemapXsl).not.toContain('Data Systems Consultant');
});

test('product context document exists for design work', async () => {
  const productPath = path.join(sourceDir, 'PRODUCT.md');
  expect(fs.existsSync(productPath), 'PRODUCT.md should exist').toBe(true);

  const productDoc = fs.readFileSync(productPath, 'utf8');
  expect(productDoc).toContain('register: brand');
  expect(productDoc).toContain('## Users');
  expect(productDoc).toContain('## Product Purpose');
  expect(productDoc).toContain('## Machine-Readable SEO Policy');
  expect(productDoc).toContain('## Brand Personality');
  expect(productDoc).toContain('## Anti-References');
  expect(productDoc).toContain('verified business intelligence');
  expect(productDoc).toContain('marked by status');
  expect(productDoc).toContain('Reflections and Parichay');
  expect(productDoc).not.toMatch(/freelance/i);
});
