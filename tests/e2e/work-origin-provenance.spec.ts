import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

test('the comparison belongs to its visible project, never to a hidden category', async ({
  page,
}) => {
  const comparison = page.locator('[data-work-discovery]');
  await page.goto('/work/?category=dsp&view=index');
  await expect(comparison).toBeHidden();
  await page.locator('[data-work-filter=vlsi]').click();
  await expect(comparison).toBeVisible();
  await comparison.click();
  await expect(page).toHaveURL(
    /category=vlsi&view=index&from=work&at=work-discovery#prefetch-comparison$/,
  );
  await page.locator('[data-proof-return]').click();
  await expect(page).toHaveURL(/category=vlsi&view=index&at=work-discovery$/);
  await expect(comparison).toBeFocused();
  await expect(comparison).toBeInViewport({ ratio: 1 });
});

test('off-filter search returns to the search button, not a hidden case row or query history', async ({
  page,
}) => {
  await page.goto('/work/?category=dsp&view=cards');
  const search = page.locator('[data-work-toolbar] [data-open-cmd]');
  await search.click();
  await page.locator('[data-cmd-input]').fill('memory prefetch');
  await page.locator('[data-cmd-input]').press('Enter');
  await expect(page).toHaveURL(
    /\/work\/moe-memory-wall\/\?category=dsp&view=cards&from=work&at=work-search$/,
  );
  await expect(page.locator('[data-work-return]')).toHaveAttribute(
    'href',
    '/work/?category=dsp&view=cards&at=work-search',
  );
  await page.locator('[data-work-return]').click();
  await expect(page).toHaveURL(/\/work\/\?category=dsp&view=cards&at=work-search$/);
  await expect(search).toBeFocused();
  await expect(search).toBeInViewport({ ratio: 1 });
  await expect(page.locator('[data-work-grid]')).toHaveAttribute('data-view', 'cards');
  await expect(page.locator('[data-work-filter=dsp]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#entry-moe-memory-wall')).toBeHidden();
  await expect(page.locator('[data-work-item]:visible')).toHaveCount(3);
  // Search context is a stable control, never stored or reconstructed query text.
  await search.click();
  await expect(page.locator('[data-cmd-input]')).toHaveValue('');
});

test('a known row that becomes ineligible focuses the active filter without widening it', async ({
  page,
}) => {
  await page.goto('/work/?category=dsp&view=index&at=moe-memory-wall');
  await expect(page.locator('#entry-moe-memory-wall')).toBeHidden();
  await expect(page.locator('[data-work-filter=dsp]')).toBeFocused();
  await expect(page.locator('[data-work-item]:visible')).toHaveCount(3);
});
