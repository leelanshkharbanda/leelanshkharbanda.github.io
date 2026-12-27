import { expect, test } from '@playwright/test';
test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

test('the opening result and an About reading note return to the actual source link', async ({
  page,
}) => {
  for (const [path, selector, expected] of [
    ['/', '#opening-note', '/#opening-note'],
    ['/about/', '#reading-hpc-boost', '/about/#reading-hpc-boost'],
  ]) {
    await page.goto(path);
    await page.locator(selector!).click();
    const back = page.locator('[data-work-return]');
    await expect(back).toHaveAttribute('href', expected!);
    await back.click();
    await expect(page.locator(selector!)).toBeInViewport();
  }
});
test('a channel-sketch return survives a second case and restores the selected result', async ({
  page,
}) => {
  await page.goto('/?sketch=null#channel-sketch');
  await expect(page.locator('[data-toy-gain]')).toContainText('-15.4');
  await page.locator('.sketch-band__next a').first().click();
  await page.locator('[data-related-project]').click();
  const back = page.locator('[data-work-return]');
  await expect(back).toHaveAttribute('href', '/?sketch=null#channel-sketch');
  await back.click();
  await expect(page.locator('[data-toy-gain]')).toContainText('-15.4');
  await expect(page.locator('[data-toy-preset="null"]')).toHaveAttribute('aria-pressed', 'true');
  const slider = page.locator('[data-toy-range="transmitter"]').first();
  await slider.focus();
  await slider.press('ArrowRight');
  await expect(page).not.toHaveURL(/sketch=null/);
  await expect(page.locator('[data-toy-preset="null"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.sketch-band__next a').first()).not.toHaveAttribute(
    'href',
    /sketch=null/,
  );
});
test('a direct shared or invalid origin can never turn the site return into an arbitrary place', async ({
  page,
}) => {
  await page.goto('/work/chronos-dsp/?from=about&at=not-a-real-note');
  await expect(page.locator('[data-work-return]')).toHaveAttribute('href', '/work/');
  await page.goto('/work/riscv-simulator/?from=home&at=channel-sketch&sketch=not-a-preset');
  await expect(page.locator('[data-work-return]')).toHaveAttribute('href', '/#channel-sketch');
});
