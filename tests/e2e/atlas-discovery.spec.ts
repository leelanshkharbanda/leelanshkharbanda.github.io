import { expect, test } from '@playwright/test';

test('Home project atlas opens the exact index row and retains the filtered case return', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/');
  const header = page.locator('.atlas-header');
  expect((await header.boundingBox())!.height).toBeLessThanOrEqual(72);
  await expect(page.locator('.atlas-mobile-direct a')).toHaveCount(2);
  const specimen = page.locator('[data-atlas-specimen="moe-memory-wall"]');
  await specimen.locator('[data-specimen-index]').click();
  const row = page.locator('#entry-moe-memory-wall .work-item__row');
  await expect(row).toBeFocused();
  await expect(page.locator('[data-work-item]:visible')).toHaveCount(5);
  const headerBottom =
    (await page.locator('[data-work-toolbar]').boundingBox())!.y +
    (await page.locator('[data-work-toolbar]').boundingBox())!.height;
  expect((await row.boundingBox())!.y).toBeGreaterThanOrEqual(headerBottom);
  await row.click();
  await expect(page).toHaveURL(/\/work\/moe-memory-wall\/\?category=vlsi&view=index$/);
  await page.locator('[data-work-return]').click();
  await expect(row).toBeFocused();
  expect((await row.boundingBox())!.y).toBeGreaterThanOrEqual(headerBottom);
});

test('Keep is explicit, compares evidence without global counters, persists and removes', async ({
  page,
}) => {
  await page.goto('/work/');
  const pocket = page.locator('[data-atlas-pocket]');
  const toggle = page.getByRole('button', { name: 'Shortlist', exact: true });
  await expect(pocket).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('[data-pocket-keep]:visible')).toHaveCount(0);
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('[data-pocket-keep]:visible')).toHaveCount(12);
  await page.locator('[data-pocket-keep="moe-memory-wall"]').click();
  const speaker = page.getByRole('button', { name: 'Keep Phase-Based Speaker Verification' });
  await speaker.click();
  await expect(page.locator('[data-pocket-keep="speaker-verification"]')).toHaveAccessibleName(
    'Kept ✓ Phase-Based Speaker Verification',
  );
  await expect(pocket.locator('[data-pocket-entry]:visible')).toHaveCount(2);
  await expect(pocket.locator('[data-pocket-entry="moe-memory-wall"]')).toContainText(
    'Group coursework',
  );
  await expect(pocket.locator('[data-pocket-entry="speaker-verification"]')).toContainText(
    'Individual coursework',
  );
  await expect(pocket).toContainText('not a ranking');
  await expect(page.locator('[data-pocket-keep="fsm-encoding"]')).toHaveAttribute(
    'aria-disabled',
    'true',
  );
  await page.reload();
  await expect(pocket.locator('[data-pocket-entry]:visible')).toHaveCount(2);
  await pocket
    .locator('[data-pocket-entry="speaker-verification"]')
    .getByRole('link', { name: 'Read evidence' })
    .click();
  await expect(page.locator('#course-evidence')).toBeVisible();
  await page.locator('[data-work-return]').click();
  await expect(pocket.locator('[data-pocket-entry]:visible')).toHaveCount(2);
  await page.locator('[data-pocket-remove="speaker-verification"]').click();
  await expect(pocket.locator('[data-pocket-entry]:visible')).toHaveCount(1);
  await expect(page.locator('[data-pocket-keep="speaker-verification"]')).toHaveAccessibleName(
    'Keep Phase-Based Speaker Verification',
  );
  await expect(toggle).toBeFocused();
  await page.keyboard.press('Space');
  await expect(pocket).toBeHidden();
  await page.keyboard.press('Space');
  await expect(pocket.locator('[data-pocket-entry]:visible')).toHaveCount(1);
  await expect(page.locator('[data-pocket-keep="fsm-encoding"]')).toHaveAttribute(
    'aria-disabled',
    'false',
  );
});

test('no-script Atlas keeps native project, résumé, and menu links', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 664 },
    javaScriptEnabled: false,
  });
  const page = await context.newPage();
  await page.goto('/');
  await expect(
    page.locator('.atlas-mobile-direct').getByRole('link', { name: 'Résumé' }),
  ).toBeVisible();
  await page.locator('.mobile-nav summary').click();
  await expect(page.locator('.mobile-nav').getByRole('link', { name: 'About' })).toBeVisible();
  await expect(page.locator('.atlas-menu-search')).toBeHidden();
  await page.locator('[data-atlas-specimen="chronos-dsp"] [data-specimen-index]').click();
  await expect(page.locator('.work-item__row:visible')).toHaveCount(12);
  await expect(page.locator('[data-atlas-pocket]')).toBeHidden();
  await expect(page.locator('[data-pocket-toggle]')).toBeHidden();
  await page.locator('#entry-chronos-dsp .work-item__row').click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chronos-DSP');
  await context.close();
});
