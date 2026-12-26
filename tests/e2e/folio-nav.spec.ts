import { expect, test } from '@playwright/test';

test('work toolbar filters categories via URL and switches to dense datasheet view', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/work/?view=cards');

  const toolbar = page.locator('[data-work-toolbar]');
  await expect(toolbar).toBeVisible();
  const toolbarHeight = await toolbar.evaluate((el) => el.getBoundingClientRect().height);
  expect(toolbarHeight).toBeLessThanOrEqual(54);

  const dspBtn = page.locator('[data-work-filter="dsp"]');
  await dspBtn.click();
  await expect(dspBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/view=cards&category=dsp$|category=dsp&view=cards$/);

  const visibleItems = page.locator('.work-item:visible');
  await expect(visibleItems).toHaveCount(3);

  await page.locator('[data-work-filter="all"]').click();
  await expect(visibleItems).toHaveCount(12);

  const indexBtn = page.locator('[data-view-btn="index"]');
  await indexBtn.click();
  await expect(indexBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-work-grid]')).toHaveAttribute('data-view', 'index');
  await expect(page.locator('.work-index-header')).toBeVisible();
  await expect(page.locator('.work-item__row').first()).toBeVisible();
  await expect(page.locator('.work-item__card:visible')).toHaveCount(0);
});

test('work toolbar slash shortcut focuses category controls and honors initial query param', async ({
  page,
}) => {
  await page.goto('/work/?category=vlsi');
  await expect(page.locator('[data-work-filter="vlsi"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.work-item:visible')).toHaveCount(5);

  await page.keyboard.press('Slash');
  await expect(page.locator('#cmd-console')).toBeVisible();
  await expect(page.locator('#cmd-console-input')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#cmd-console')).toBeHidden();
});
