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
  await page.locator('.desktop-nav .atlas-nav-list a[href="/work/"]').click();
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

test('the opaque cobalt cover joins the paper proof fold without dither leakage', async ({
  page,
}) => {
  // The approved Macro cover is full cobalt, not a cobalt card on exposed paper.
  // Sample the actual cover and proof surfaces and retain the separate renderer
  // lifecycle/animation contracts above.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const width of [1101, 1440, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const canvas = page.locator('[data-dither-field]');
    await expect(canvas).toHaveAttribute('data-ready', 'true');
    await expect(canvas).toHaveAttribute('data-motion', 'static');
    await page.evaluate(() => document.fonts.ready);
    const regions = await page.evaluate(() => {
      const hero = document.querySelector('.home-art')!;
      const copy = hero.querySelector('.hero-copy')!.getBoundingClientRect();
      const proof = hero.querySelector('.blue-hero-proof')!;
      const proofBox = proof.getBoundingClientRect();
      const clip = (x: number, y: number, width: number, height: number) => ({
        x: Math.ceil(x),
        y: Math.ceil(y),
        width,
        height,
      });
      return {
        foldGap: proofBox.top - copy.bottom,
        coverPaint: getComputedStyle(hero, '::before').backgroundImage,
        proofPaint: getComputedStyle(proof, '::before').backgroundColor,
        proofPaintWidth: parseFloat(getComputedStyle(proof, '::before').width),
        // Stable interior samples avoid text, the illuminated chip, and outlines.
        cover: clip(copy.right - 42, copy.top + 12, 28, 36),
        proof: clip(proofBox.left + 200, proofBox.top + 5, 50, 12),
      };
    });
    expect(Math.abs(regions.foldGap), `${width}px continuous fold`).toBeLessThanOrEqual(1);
    expect(regions.coverPaint).toContain('linear-gradient');
    expect(regions.coverPaint).toMatch(/rgb\(36,\s*68,\s*196\)/);
    expect(regions.proofPaint).toBe('rgb(251, 249, 239)');
    expect(regions.proofPaintWidth).toBeGreaterThanOrEqual(width - 1);
    const withCover = await page.screenshot({ clip: regions.cover, scale: 'css' });
    const withProof = await page.screenshot({ clip: regions.proof, scale: 'css' });
    await page.addStyleTag({ content: '.dither-field { display: none !important; }' });
    const withoutCover = await page.screenshot({ clip: regions.cover, scale: 'css' });
    const withoutProof = await page.screenshot({ clip: regions.proof, scale: 'css' });
    expect(await meanChannelDifference(withCover, withoutCover), `${width}px cobalt`).toBe(0);
    expect(await meanChannelDifference(withProof, withoutProof), `${width}px ivory proof`).toBe(0);
  }
});
