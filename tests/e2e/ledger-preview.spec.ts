import { expect, test } from '@playwright/test';

test('home ledger slips reveal on hover and focus without breaking contract', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  const cells = page.locator('.home-ledger__cell');
  const first = cells.first();
  const firstSlip = first.locator('[data-ledger-slip]');

  await expect(firstSlip).toBeHidden();
  await expect(first).toHaveCSS('background-color', 'rgb(29, 30, 25)');

  await first.hover();
  await expect(firstSlip).toBeVisible();
  await expect(first).toHaveCSS('background-color', 'rgb(223, 255, 104)');
  await expect(firstSlip).toHaveCSS('pointer-events', 'none');

  const clear = await page.evaluate(() => {
    const slip = document.querySelector('[data-ledger-slip]')!.getBoundingClientRect();
    const chip = document.querySelector('[data-chip-companion]')!.getBoundingClientRect();
    const btns = document.querySelector('.hero-actions')!.getBoundingClientRect();
    return {
      aboveBtns: slip.top >= btns.bottom,
      belowChip: slip.top >= chip.bottom - 2,
      inViewport: slip.left >= 0 && slip.right <= window.innerWidth && slip.top >= 0,
    };
  });
  expect(clear).toEqual({ aboveBtns: true, belowChip: true, inViewport: true });

  await page.mouse.move(0, 0);
  await expect(firstSlip).toBeHidden();

  const tabKey = testInfo.project.name === 'webkit' ? 'Alt+Tab' : 'Tab';
  await page.locator('[data-chip-trigger]').focus();
  await page.keyboard.press(tabKey);
  await expect(first).toBeFocused();
  await expect(firstSlip).toBeVisible();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(firstSlip).toHaveCSS('transition-duration', '0s');
});

test('kladde release slip links to /work/kladde/ cleanly', async ({ page }) => {
  await page.goto('/');
  const slip = page.locator('[data-kladde-slip]');
  await expect(slip).toBeVisible();
  await expect(slip).toHaveAttribute('href', '/work/kladde/');
  await expect(slip).toContainText('Kladde');
  await expect(slip.locator('img[src="/kladde.png"]')).toBeVisible();
});
