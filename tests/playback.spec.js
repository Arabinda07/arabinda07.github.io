const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });

test('a failed night sheet leaves only the night background', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.route('**/*-night-moving.png', route => route.abort());
  await page.goto('/');
  await expect(page.locator('.still.live')).toBeVisible();
  const failed = page.waitForEvent('requestfailed', r => r.url().endsWith('-night-moving.png'));
  await page.locator('#theme').click();
  await failed;
  const empty = await page.locator('.still canvas').evaluate(c =>
    !c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(Boolean));
  expect(empty).toBe(true);
});

test('a theme switch decodes the moving sheet once', async ({ page }) => {
  await page.addInitScript(() => {
    const decode = HTMLImageElement.prototype.decode;
    window.sheets = 0;
    HTMLImageElement.prototype.decode = function () {
      if (this.src.endsWith('-moving.png')) window.sheets++;
      return decode.call(this);
    };
  });
  await page.goto('/');
  await expect(page.locator('.still.live')).toBeVisible();
  await page.locator('#theme').click();
  await expect(page.locator('.still.live')).toBeVisible();
  expect(await page.evaluate(() => window.sheets)).toBe(2);
});

test('live motion preferences preserve a manual pause', async ({ page }) => {
  await page.goto('/');
  const motion = page.locator('#motion');
  await expect(motion).toHaveAccessibleName('Pause');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(motion).toHaveAccessibleName('Play');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(motion).toHaveAccessibleName('Pause');
  await motion.click();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(motion).toHaveAccessibleName('Play');
});

test('missing animation data keeps the playback control hidden', async ({ page }) => {
  await page.route('**/*-moving.js', route => route.abort());
  await page.goto('/');
  await expect(page.locator('#theme')).toBeEnabled();
  await expect(page.locator('#motion')).toBeHidden();
});
