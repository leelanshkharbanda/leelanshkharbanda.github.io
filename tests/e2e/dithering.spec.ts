import { expect, test } from '@playwright/test';
import sharp from 'sharp';

const meanChannelDifference = async (first: Buffer, second: Buffer) => {
  const [firstPixels, secondPixels] = await Promise.all([
    sharp(first).removeAlpha().raw().toBuffer(),
    sharp(second).removeAlpha().raw().toBuffer(),
  ]);
  if (firstPixels.length !== secondPixels.length) return 0;

  let difference = 0;
  for (let index = 0; index < firstPixels.length; index += 1) {
    difference += Math.abs(firstPixels[index] - secondPixels[index]);
  }
  return difference / firstPixels.length;
};

test('dither field renders and persists without covering project content', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');

  const canvas = page.locator('[data-dither-field]');
  await expect(canvas).toHaveAttribute('aria-hidden', 'true');
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  await expect(canvas).toHaveAttribute('data-motion', 'animated');
  expect(await canvas.evaluate((element) => getComputedStyle(element).imageRendering)).toBe(
    'pixelated',
  );

  await page.mouse.move(420, 320, { steps: 4 });
  await page.evaluate(() => {
    (window as unknown as { __ditherCanvas?: Element | null }).__ditherCanvas =
      document.querySelector('[data-dither-field]');
  });
  await page.locator('.desktop-nav .nav-list--base a[href="/work/"]').click();
  await page.waitForURL('**/work/');
  expect(
    await page.evaluate(
      () =>
        document.querySelector('[data-dither-field]') ===
        (window as unknown as { __ditherCanvas?: Element | null }).__ditherCanvas,
    ),
  ).toBe(true);

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});

test('dither field updates bitmap frames smoothly on pointer input', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  const canvas = page.locator('[data-dither-field]');
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  const hero = page.locator('.playground-hero');
  const before = await hero.screenshot();
  await page.mouse.move(720, 420, { steps: 10 });
  await page.waitForTimeout(120);
  const after = await hero.screenshot();
  expect(await meanChannelDifference(before, after)).toBeGreaterThan(0.05);
  const box = await canvas.evaluate((el) => el.getBoundingClientRect());
  expect(box.width).toBeGreaterThanOrEqual(1400);
  expect(box.height).toBeGreaterThanOrEqual(880);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('reduced motion keeps the dither field static', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  const canvas = page.locator('[data-dither-field]');
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  await expect(canvas).toHaveAttribute('data-motion', 'static');
  await page.mouse.move(200, 200);
  await page.mouse.move(900, 500);
  await expect(canvas).toHaveAttribute('data-motion', 'static');
});

test('runtime save-data stops the dither loop', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: { saveData: false },
    });
  });
  await page.goto('/');

  const canvas = page.locator('[data-dither-field]');
  await expect(canvas).toHaveAttribute('data-motion', 'animated');
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      value: { saveData: true },
    });
  });
  await expect(canvas).toHaveAttribute('data-motion', 'static');
});

test('dither remains visible in the wide hero layout', async ({ page }) => {
  for (const width of [1101, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);

    const hero = page.locator('.playground-hero');
    const withDither = await hero.screenshot();
    await page.addStyleTag({ content: '.dither-field { display: none !important; }' });
    const withoutDither = await hero.screenshot();

    expect(await meanChannelDifference(withDither, withoutDither), `${width}px`).toBeGreaterThan(1);
  }
});
