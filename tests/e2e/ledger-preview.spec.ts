import { expect, test } from '@playwright/test';

test('Home specimens expose actual roles, evidence and stable context without hover', async ({
  page,
}) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    const cards = page.locator('[data-atlas-specimen]');
    await expect(cards).toHaveCount(3);
    const first = cards.first();
    await expect(first).toContainText('Team research');
    await expect(first).toContainText('Earlier held-out');
    await expect(cards.nth(1)).toContainText('Group coursework');
    await expect(cards.nth(1)).toContainText('(sim)');
    await expect(cards.nth(2)).toContainText('Solo');
    await first.scrollIntoViewIfNeeded();
    for (const card of await cards.all()) {
      const link = card.locator('.atlas-specimen-title');
      await expect(link).toBeVisible();
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await expect(card.locator('[data-specimen-index]')).toBeVisible();
    }
    const direct = first.getByRole('link', { name: 'Results & sources' });
    await direct.click();
    await expect(page).toHaveURL(
      /\/work\/hpc-boost\/\?from=home&at=atlas-entry-hpc-boost#ledger-title$/,
    );
    await expect(page.locator('#ledger-title')).toBeVisible();
    const back = page.locator('[data-work-return]');
    await expect(back).toHaveAttribute('href', '/#atlas-entry-hpc-boost');
    await back.click();
    await expect(page).toHaveURL(/#atlas-entry-hpc-boost$/);
    await expect(page.locator('#atlas-entry-hpc-boost')).toBeFocused();
  }
});

test('Kladde release slip returns to its actual Home link', async ({ page }) => {
  await page.goto('/');
  const slip = page.locator('[data-kladde-slip]');
  await expect(slip).toBeVisible();
  await expect(slip).toHaveAttribute('href', '/work/kladde/?from=home&at=kladde-release');
  await expect(slip).toContainText('Kladde');
  await expect(slip.locator('img[src="/kladde.png"]')).toBeVisible();
  await slip.click();
  await expect(page).toHaveURL(/\/work\/kladde\/\?from=home&at=kladde-release$/);
  const back = page.getByRole('link', { name: 'Back to the Kladde release' });
  await expect(back).toHaveAttribute('href', '/#kladde-release');
  await back.click();
  await expect(page).toHaveURL(/\/#kladde-release$/);
  await expect(slip).toBeFocused();
  await expect(slip).toBeInViewport();
});

test('Home Kladde release has an ordinary native link and explicit no-script route home', async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  try {
    const page = await context.newPage();
    await page.goto('/');
    const release = page.locator('#kladde-release');
    await release.click();
    await expect(page).toHaveURL(/\/work\/kladde\/\?from=home&at=kladde-release$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Kladde');
    await expect(page.getByRole('link', { name: 'Back to work' })).toHaveAttribute(
      'href',
      '/work/',
    );
    await page.getByRole('link', { name: 'Back to the Kladde release' }).click();
    await expect(page).toHaveURL(/\/#kladde-release$/);
    await expect(release).toBeInViewport();
  } finally {
    await context.close();
  }
});
