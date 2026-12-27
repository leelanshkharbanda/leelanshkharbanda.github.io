import { expect, test } from '@playwright/test';

test('a filtered project returns to the same view, filters, and place in the index', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/');

  await page.getByRole('button', { name: 'VLSI / ARCH' }).click();
  await page.getByRole('button', { name: 'INDEX', exact: true }).click();
  await expect(page).toHaveURL(/\/work\/\?category=vlsi&view=index$/);

  const row = page.locator('#entry-moe-memory-wall .work-item__row');
  await row.click();
  await expect(page).toHaveURL(/\/work\/moe-memory-wall\/\?category=vlsi&view=index$/);
  const back = page.getByRole('link', { name: 'Back to work' });
  await expect(back).toHaveAttribute('href', '/work/?category=vlsi&view=index&at=moe-memory-wall');
  await back.click();

  await expect(page).toHaveURL(/\/work\/\?category=vlsi&view=index&at=moe-memory-wall$/);
  await expect(page.getByRole('button', { name: 'VLSI / ARCH' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('button', { name: 'INDEX', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.locator('.work-item:visible')).toHaveCount(5);
  await expect(page.locator('.work-item__card:visible')).toHaveCount(0);
  await expect(row).toBeInViewport();
  await expect(row).toBeFocused();

  await page.reload();
  await expect(page.locator('[data-work-grid]')).toHaveAttribute('data-view', 'index');
  await expect(row).toBeInViewport();
  await page.getByRole('button', { name: /^ALL/ }).click();
  await page.getByRole('button', { name: 'CARDS', exact: true }).click();
  await expect(page).toHaveURL(/\/work\/\?view=cards$/);
  await expect(page.locator('#entry-moe-memory-wall h3 a')).toHaveAttribute(
    'href',
    '/work/moe-memory-wall/?view=cards',
  );
});

test('quick search opens a new case with the same Work context', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/?category=dsp&view=index');
  await page.locator('[data-work-toolbar] [data-open-cmd]').click();
  await page.locator('[data-cmd-input]').fill('speaker verification');
  await page.locator('[data-cmd-id="open-speaker-verification"]').click();
  await expect(page).toHaveURL(/\/work\/speaker-verification\/\?category=dsp&view=index$/);
  await page.getByRole('link', { name: 'Back to work' }).click();
  await expect(page).toHaveURL(/\/work\/\?category=dsp&view=index&at=speaker-verification$/);
  await expect(page.locator('#entry-speaker-verification .work-item__row')).toBeFocused();
});

test('direct visits reject arbitrary return context and preserve the ordinary Work link', async ({
  page,
}) => {
  await page.goto(
    '/work/moe-memory-wall/?category=invalid&view=unknown&return=https://example.com',
  );
  await expect(page.getByRole('link', { name: 'Back to work' })).toHaveAttribute('href', '/work/');
});

test('Work remembers the selected layout without overriding explicitly linked views', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/work/');
  await expect(page.locator('[data-work-grid]')).toHaveAttribute('data-view', 'index');
  await page.getByRole('button', { name: 'CARDS', exact: true }).click();
  await page.goto('/work/');
  await expect(page.locator('[data-work-grid]')).toHaveAttribute('data-view', 'cards');
  await page.goto('/work/?view=index');
  await expect(page.locator('[data-work-grid]')).toHaveAttribute('data-view', 'index');
  await page.goto('/work/');
  await expect(page.locator('[data-work-grid]')).toHaveAttribute('data-view', 'cards');
});

test('every filter is visible and reachable in the compact phone toolbar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/work/');
  const buttons = page.locator('[data-work-filter]');
  await expect(buttons).toHaveCount(4);
  for (const button of await buttons.all()) {
    await expect(button).toBeInViewport({ ratio: 1 });
  }
  await expect(page.locator('.work-item__row').first()).toBeInViewport({ ratio: 1 });
  await page.locator('[data-work-filter=systems]').click();
  await expect(page.locator('.work-item:visible')).toHaveCount(4);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('Work and cases remain navigable', async ({ page }) => {
    await page.goto('/work/');
    await expect(page.locator('[data-work-toolbar]')).toBeHidden();
    await page.locator('#entry-moe-memory-wall .work-item__row').click();
    await expect(page).toHaveURL(/\/work\/moe-memory-wall\/$/);
    await page.getByRole('link', { name: 'Back to work' }).click();
    await expect(page).toHaveURL(/\/work\/$/);
  });
});
